// Server-only: uses the service-role client. Never import from client code.
import { createAdminClient } from "@/lib/supabase/admin";

// Confirm and unsubscribe by emailed token. Tokens live on listing_alerts.token and
// valuation_leads.email_token; both tables are server-only (service role).

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const likeExact = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export type TokenInfo = { email: string; kind: "alert" | "valuation"; confirmed: boolean; unsubscribed: boolean };

/** Who a token belongs to, or null if it's not one of ours. */
export async function lookupToken(token: string | undefined): Promise<TokenInfo | null> {
  if (!token || !UUID.test(token)) return null;
  const admin = createAdminClient();
  if (!admin) return null;
  const { data: alert } = await admin.from("listing_alerts").select("email,confirmed_at,unsubscribed_at").eq("token", token).maybeSingle();
  if (alert) return { email: alert.email, kind: "alert", confirmed: Boolean(alert.confirmed_at), unsubscribed: Boolean(alert.unsubscribed_at) };
  const { data: lead } = await admin.from("valuation_leads").select("email").eq("email_token", token).maybeSingle();
  if (!lead) return null;
  const { data: out } = await admin.from("email_optouts").select("email").eq("email", lead.email.toLowerCase()).maybeSingle();
  return { email: lead.email, kind: "valuation", confirmed: true, unsubscribed: Boolean(out) };
}

/** Stops every marketing email to the token's address: alerts and valuation follow-ups. */
export async function unsubscribeToken(token: string | undefined): Promise<boolean> {
  const info = await lookupToken(token);
  const admin = createAdminClient();
  if (!info || !admin) return false;
  const lower = info.email.toLowerCase();
  const now = new Date().toISOString();
  const results = await Promise.all([
    admin.from("email_optouts").upsert({ email: lower }, { onConflict: "email", ignoreDuplicates: true }),
    admin.from("listing_alerts").update({ unsubscribed_at: now }).ilike("email", likeExact(lower)).is("unsubscribed_at", null),
    admin.from("valuation_leads").update({ next_followup_at: null }).ilike("email", likeExact(lower)).not("next_followup_at", "is", null),
  ]);
  const failed = results.find((r) => r.error);
  if (failed) console.error("unsubscribe failed:", failed.error);
  return !failed;
}

/** Confirms listing alerts (double opt-in). Signing up again also lifts an earlier opt-out. */
export async function confirmAlertToken(token: string | undefined): Promise<boolean> {
  const info = await lookupToken(token);
  const admin = createAdminClient();
  if (!info || info.kind !== "alert" || !admin) return false;
  const { error } = await admin.from("listing_alerts").update({ confirmed_at: new Date().toISOString(), unsubscribed_at: null }).eq("token", token!);
  if (error) {
    console.error("confirm alerts failed:", error);
    return false;
  }
  await admin.from("email_optouts").delete().eq("email", info.email.toLowerCase());
  return true;
}

/** "jo***@gmail.com", so the page can show whose address it is without printing it in full. */
export function maskEmail(email: string) {
  const [user, domain] = email.split("@");
  return `${user.slice(0, 2)}${"*".repeat(Math.max(1, Math.min(6, user.length - 2)))}@${domain}`;
}
