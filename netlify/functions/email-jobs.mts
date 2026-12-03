// Netlify scheduled function, hourly:
//   1. Valuation follow-ups that are due (lib/emailSequences.ts has the copy and timing).
//   2. New-listing alerts for listings approved since the last run.
// Talks to Supabase over REST with the service role, like weekly-metrics.mts, and only
// imports import-free lib files by relative path (no "@/" aliases here).
//
// Needs, in Netlify env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// RESEND_API_KEY (EMAIL_FROM / ADMIN_EMAIL have defaults). Skips quietly without them.

import { render, unsubscribeHeaders } from "../../lib/emailLayout";
import {
  FOLLOWUP_DELAYS_DAYS,
  FOLLOWUP_STEPS,
  listingAlert,
  listingNicheKeys,
  valuationFollowup,
  wantsListing,
  type AlertListing,
  type Email,
  type ValuationLead,
} from "../../lib/emailSequences";

const FROM = process.env.EMAIL_FROM || "ViralExchange <deals@viralexchange.io>";
const REPLY_TO = process.env.ADMIN_EMAIL || "deals@viralexchange.io";
const DAY = 24 * 60 * 60 * 1000;

type Env = { url: string; key: string; resend: string };

async function db<T>(env: Env, path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${env.url}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: env.key,
      Authorization: `Bearer ${env.key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`${init.method || "GET"} ${path.split("?")[0]}: ${res.status} ${await res.text().catch(() => "")}`);
  return (await res.json()) as T;
}

type Outgoing = { to: string; token: string; email: Email };

const message = (o: Outgoing) => ({
  from: FROM,
  to: [o.to],
  reply_to: REPLY_TO,
  subject: o.email.subject,
  ...render(o.email.content),
  headers: unsubscribeHeaders(o.token),
});

/** Sends through Resend's batch endpoint, 100 at a time. Returns how many were accepted. */
async function sendAll(env: Env, out: Outgoing[]) {
  let sent = 0;
  for (let i = 0; i < out.length; i += 100) {
    const chunk = out.slice(i, i + 100);
    const res = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.resend}`, "Content-Type": "application/json" },
      body: JSON.stringify(chunk.map(message)),
    });
    if (res.ok) sent += chunk.length;
    else console.error("email-jobs: send failed", res.status, await res.text().catch(() => ""));
  }
  return sent;
}

async function optedOut(env: Env): Promise<Set<string>> {
  const rows = await db<{ email: string }[]>(env, "email_optouts?select=email");
  return new Set(rows.map((r) => r.email));
}

// 1. Valuation follow-ups -------------------------------------------------------

type LeadRow = ValuationLead & { id: string; email: string; followup_step: number };

async function followups(env: Env, out: Set<string>) {
  const now = new Date().toISOString();
  const due = await db<LeadRow[]>(
    env,
    `valuation_leads?select=id,email,channel_name,channel_url,subscribers,valuation_low_usd,valuation_high_usd,tier,confidence,email_token,followup_step&next_followup_at=lte.${encodeURIComponent(now)}&order=next_followup_at.asc&limit=50`,
  );
  const batch: Outgoing[] = [];
  for (const lead of due) {
    const step = lead.followup_step;
    const next = step + 1 < FOLLOWUP_STEPS ? new Date(Date.now() + FOLLOWUP_DELAYS_DAYS[step + 1] * DAY).toISOString() : null;
    const email = valuationFollowup(step, lead);

    // Stop if they opted out, already listed this channel, or the sequence is over.
    let stop = !email || out.has(lead.email.toLowerCase());
    if (!stop && lead.channel_url) {
      const listed = await db<{ id: string }[]>(env, `listings?select=id&channel_url=eq.${encodeURIComponent(lead.channel_url)}&limit=1`);
      stop = listed.length > 0;
    }

    // Claim the row (only if no other run moved it) before sending, so nothing goes twice.
    const claimed = await db<{ id: string }[]>(env, `valuation_leads?id=eq.${lead.id}&followup_step=eq.${step}`, {
      method: "PATCH",
      body: JSON.stringify(stop ? { next_followup_at: null } : { followup_step: step + 1, next_followup_at: next }),
    });
    if (!stop && email && claimed.length) batch.push({ to: lead.email, token: lead.email_token, email });
  }
  const sent = await sendAll(env, batch);
  console.log(`email-jobs: ${due.length} follow-ups due, ${sent} sent`);
}

// 2. New-listing alerts -----------------------------------------------------------

type ListingRow = AlertListing & { id: string };
type Subscriber = { email: string; niches: string[]; token: string };

async function alerts(env: Env, out: Set<string>) {
  const since = new Date(Date.now() - 7 * DAY).toISOString();
  const fresh = await db<ListingRow[]>(
    env,
    `listings?select=id,niche,sub_niche,subscribers,monthly_views,asking_price_usd,verified_monthly_revenue_usd&status=eq.available&alerted_at=is.null&approved_at=gte.${encodeURIComponent(since)}&order=approved_at.asc`,
  );
  if (!fresh.length) return;

  const subs = (await db<Subscriber[]>(env, "listing_alerts?select=email,niches,token&confirmed_at=not.is.null&unsubscribed_at=is.null")).filter(
    (s) => !out.has(s.email.toLowerCase()),
  );

  for (const listing of fresh) {
    // Claim it first: a listing is announced once, even if two runs overlap.
    const claimed = await db<{ id: string }[]>(env, `listings?id=eq.${listing.id}&alerted_at=is.null`, {
      method: "PATCH",
      body: JSON.stringify({ alerted_at: new Date().toISOString() }),
    });
    if (!claimed.length) continue;
    const keys = listingNicheKeys(listing.niche, listing.sub_niche);
    const batch = subs.filter((s) => wantsListing(s.niches, keys)).map((s) => ({ to: s.email, token: s.token, email: listingAlert(listing, s.token) }));
    const sent = await sendAll(env, batch);
    console.log(`email-jobs: listing ${listing.id} announced to ${sent} of ${batch.length} subscribers`);
  }
}

async function emailJobs() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resend = process.env.RESEND_API_KEY;
  if (!url || !key || !resend) {
    console.log("email-jobs: skipped, missing", [!url && "NEXT_PUBLIC_SUPABASE_URL", !key && "SUPABASE_SERVICE_ROLE_KEY", !resend && "RESEND_API_KEY"].filter(Boolean).join(", "));
    return;
  }
  const env = { url, key, resend };
  const out = await optedOut(env);
  // Run both even if one fails.
  for (const job of [followups, alerts]) {
    try {
      await job(env, out);
    } catch (e) {
      console.error(`email-jobs: ${job.name} failed:`, (e as Error).message);
    }
  }
}

export default emailJobs;

export const config = { schedule: "@hourly" };
