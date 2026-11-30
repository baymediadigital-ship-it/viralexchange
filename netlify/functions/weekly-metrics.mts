// Netlify scheduled function: emails the weekly metrics report to ADMIN_EMAIL every
// Monday at 06:00 UTC (09:00 Nairobi). Kept dependency-free on purpose: it only
// imports lib/analytics/report.ts, which has no imports of its own.
//
// Needs, in Netlify env: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
// RESEND_API_KEY (plus EMAIL_FROM / ADMIN_EMAIL, which have defaults).
// It skips quietly, with a log line, if any of the first three is missing.

import { weeklyReport, type Metrics } from "../../lib/analytics/report";

async function weeklyMetrics() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const resendKey = process.env.RESEND_API_KEY;
  if (!supabaseUrl || !serviceKey || !resendKey) {
    console.log("weekly-metrics: skipped, missing", [!supabaseUrl && "NEXT_PUBLIC_SUPABASE_URL", !serviceKey && "SUPABASE_SERVICE_ROLE_KEY", !resendKey && "RESEND_API_KEY"].filter(Boolean).join(", "));
    return;
  }

  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/admin_metrics`, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_days: 7 }),
  });
  if (!res.ok) {
    console.error("weekly-metrics: admin_metrics failed", res.status, await res.text().catch(() => ""));
    return;
  }
  const metrics = (await res.json()) as Metrics;
  const { subject, text, html } = weeklyReport(metrics, "https://viralexchange.io");

  const mail = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM || "ViralExchange <deals@viralexchange.io>",
      to: [process.env.ADMIN_EMAIL || "deals@viralexchange.io"],
      subject,
      text,
      html,
    }),
  });
  if (!mail.ok) console.error("weekly-metrics: email failed", mail.status, await mail.text().catch(() => ""));
  else console.log("weekly-metrics: sent");
}

export default weeklyMetrics;

export const config = { schedule: "0 6 * * 1" };
