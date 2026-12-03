"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cleanFirstTouch } from "@/lib/analytics/leadSource";
import { emailValuationReport } from "@/lib/email";
import { isEmail } from "@/lib/emailLayout";
import { FOLLOWUP_DELAYS_DAYS } from "@/lib/emailSequences";

export type SubmitValuationLeadInput = {
  email: string;
  channelName: string;
  channelUrl: string;
  subscribers?: number;
  valuationLowUsd: number;
  valuationHighUsd: number;
  tier: string;
  niche: string;
  confidence: string;
  firstTouch?: string;
};

/** At most this many report emails to one address per day, so the tool can't be used to spam someone. */
const REPORTS_PER_DAY = 3;

const likeExact = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);

export async function submitValuationLead(input: SubmitValuationLeadInput) {
  const email = input.email?.trim() ?? "";
  if (!isEmail(email) || email.length > 254) return { error: "Please enter a valid email." };

  const row = {
    email,
    channel_name: input.channelName?.slice(0, 200) || null,
    channel_url: input.channelUrl?.slice(0, 300) || null,
    subscribers: input.subscribers ?? null,
    valuation_low_usd: input.valuationLowUsd,
    valuation_high_usd: input.valuationHighUsd,
    tier: input.tier,
    niche: input.niche,
    confidence: input.confidence,
    first_touch: cleanFirstTouch(input.firstTouch),
  };

  // Without the service key (local dev), save the lead the old way and send nothing.
  const admin = createAdminClient();
  if (!admin) {
    const supabase = await createClient();
    const { error } = await supabase.from("valuation_leads").insert(row);
    if (error) {
      console.error("submitValuationLead failed:", error);
      return { error: "Something went wrong. Please try again." };
    }
    return { success: true };
  }

  const same = () => admin.from("valuation_leads").select("id", { count: "exact", head: true }).ilike("email", likeExact(email));
  const [{ count: recent }, { count: onSequence }, { data: optedOut }] = await Promise.all([
    same().gte("created_at", new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()),
    same().not("next_followup_at", "is", null),
    admin.from("email_optouts").select("email").eq("email", email.toLowerCase()).maybeSingle(),
  ]);

  // One follow-up sequence per address at a time, and none for anyone who opted out.
  const startSequence = !optedOut && !onSequence;
  const email_token = crypto.randomUUID();
  const { error } = await admin.from("valuation_leads").insert({
    ...row,
    email_token,
    followup_step: 0,
    next_followup_at: startSequence ? new Date(Date.now() + FOLLOWUP_DELAYS_DAYS[0] * 24 * 60 * 60 * 1000).toISOString() : null,
  });
  if (error) {
    console.error("submitValuationLead failed:", error);
    return { error: "Something went wrong. Please try again." };
  }

  if ((recent ?? 0) < REPORTS_PER_DAY) {
    await emailValuationReport(email, {
      channel_name: row.channel_name,
      channel_url: row.channel_url,
      subscribers: row.subscribers,
      valuation_low_usd: row.valuation_low_usd,
      valuation_high_usd: row.valuation_high_usd,
      tier: row.tier,
      confidence: row.confidence,
      email_token,
    });
  }
  return { success: true };
}
