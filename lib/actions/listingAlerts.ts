"use server";

import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanFirstTouch } from "@/lib/analytics/leadSource";
import { emailAlertConfirm } from "@/lib/email";
import { isEmail } from "@/lib/emailLayout";
import { ALERT_NICHE_KEYS } from "@/lib/emailSequences";
import { confirmAlertToken, unsubscribeToken } from "@/lib/emailPrefs";
import { looksLikeBot } from "@/lib/spam";

const likeExact = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
/** Don't resend the confirm email to one address more often than this. */
const CONFIRM_RESEND_MS = 10 * 60 * 1000;

const DONE = { success: true, message: "Check your inbox and click the link to confirm. Alerts start once you do." } as const;

export async function subscribeToAlerts(input: { email: string; niches: string[]; firstTouch?: string; website?: string; startedAt?: number }) {
  if (looksLikeBot(input)) return DONE;
  const email = input.email?.trim() ?? "";
  if (!isEmail(email) || email.length > 254) return { error: "Enter a valid email address." };
  const niches = [...new Set((input.niches || []).filter((n) => ALERT_NICHE_KEYS.includes(n)))];

  const admin = createAdminClient();
  if (!admin) return { error: "Alerts aren't available right now. Please try again later." };

  const { data: existing } = await admin
    .from("listing_alerts")
    .select("id,token,confirmed_at,unsubscribed_at,last_sent_at")
    .ilike("email", likeExact(email))
    .maybeSingle();

  // Same answer whether or not the address is already subscribed, so the form can't be used to check who is.
  if (existing?.confirmed_at && !existing.unsubscribed_at) return DONE;

  let token: string;
  if (existing) {
    if (existing.last_sent_at && Date.now() - new Date(existing.last_sent_at).getTime() < CONFIRM_RESEND_MS) return DONE;
    token = existing.token;
    const { error } = await admin
      .from("listing_alerts")
      .update({ niches, confirmed_at: null, unsubscribed_at: null, last_sent_at: new Date().toISOString() })
      .eq("id", existing.id);
    if (error) return failed(error);
  } else {
    const { data, error } = await admin
      .from("listing_alerts")
      .insert({ email, niches, first_touch: cleanFirstTouch(input.firstTouch), last_sent_at: new Date().toISOString() })
      .select("token")
      .single();
    if (error || !data) return failed(error);
    token = data.token;
  }

  await emailAlertConfirm(email, token, niches);
  return DONE;
}

function failed(error: unknown) {
  console.error("subscribeToAlerts failed:", error);
  return { error: "Something went wrong. Please try again." };
}

// Buttons on /email. Forms post here, so link scanners that open emailed links can't trigger them.

export async function confirmAlertsAction(formData: FormData) {
  const t = String(formData.get("t") || "");
  const ok = await confirmAlertToken(t);
  redirect(`/email?t=${encodeURIComponent(t)}&a=confirm&r=${ok ? "ok" : "err"}`);
}

export async function unsubscribeAction(formData: FormData) {
  const t = String(formData.get("t") || "");
  const ok = await unsubscribeToken(t);
  redirect(`/email?t=${encodeURIComponent(t)}&a=unsubscribe&r=${ok ? "ok" : "err"}`);
}
