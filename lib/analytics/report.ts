// The admin metrics report: its shape (from the admin_metrics() SQL function),
// friendly source names, and the weekly email. Deliberately has no imports, so the
// Netlify scheduled function (netlify/functions/weekly-metrics.mts) can bundle it.

export type Metrics = {
  days: number;
  generated_at: string;
  traffic: {
    visitors: number;
    visitors_prev: number;
    pageviews: number;
    sources: { source: string; visits: number }[];
    landing_pages: { path: string; visits: number }[];
    mobile_share: number | null;
  };
  funnel: {
    valuations_run: number;
    valuation_leads: number;
    signups: number;
    listings_submitted: number;
    listings_approved: number;
    inquiries: number;
    buyer_applications: number;
    deals_closed: number;
    volume_closed: number;
  };
  lead_sources: {
    told_us: { source: string; leads: number }[];
    landed_from: { source: string; kind: string; leads: number }[];
    untracked: number;
  };
  marketplace: {
    live_listings: number;
    pending_review: number;
    pipeline: Record<string, number>;
    listings_checked: number;
    listings_with_inquiry_14d: number;
    median_days_to_first_inquiry: number | null;
  };
};

/** "How did you hear about us?" options, stored by value. */
export const HEARD_FROM = [
  { value: "x", label: "X (Twitter)" },
  { value: "google", label: "Google search" },
  { value: "youtube", label: "YouTube" },
  { value: "referral", label: "A friend or past client" },
  { value: "community", label: "A Telegram, WhatsApp or Discord group" },
  { value: "ai", label: "ChatGPT or another AI assistant" },
  { value: "other", label: "Somewhere else" },
] as const;

const HOSTS: [RegExp, string][] = [
  [/^(t\.co|x\.com|twitter\.com|mobile\.twitter\.com)$/, "X"],
  [/(^|\.)google\.[a-z.]+$|googlequicksearchbox/, "Google"],
  [/(^|\.)bing\.com$/, "Bing"],
  [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
  [/(^|\.)youtube\.com$|^youtu\.be$/, "YouTube"],
  [/^t\.me$|(^|\.)telegram\.org$/, "Telegram"],
  [/(^|\.)chatgpt\.com$|chat\.openai\.com$/, "ChatGPT"],
  [/(^|\.)perplexity\.ai$/, "Perplexity"],
  [/(^|\.)claude\.ai$/, "Claude"],
  [/(^|\.)facebook\.com$|^fb\.me$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)reddit\.com$/, "Reddit"],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
];

/** Turns a raw source ("t.co", "utm:newsletter", "direct") into a readable name. */
export function sourceLabel(raw: string): string {
  if (!raw || raw === "direct") return "Direct or unknown";
  if (raw.startsWith("utm:")) {
    const s = raw.slice(4);
    const known = HOSTS.find(([re]) => re.test(s) || re.test(`${s}.com`));
    return `${known ? known[1] : s} (tagged link)`;
  }
  const host = raw.replace(/^www\./, "");
  return HOSTS.find(([re]) => re.test(host))?.[1] ?? host;
}

export const heardFromLabel = (v: string) => HEARD_FROM.find((h) => h.value === v)?.label ?? v;

/** Sums rows whose raw sources map to the same label, biggest first. */
export function groupByLabel<T>(rows: T[], raw: (r: T) => string, n: (r: T) => number, label = sourceLabel) {
  const totals = new Map<string, number>();
  for (const r of rows) {
    const k = label(raw(r));
    totals.set(k, (totals.get(k) ?? 0) + n(r));
  }
  return [...totals].sort((a, b) => b[1] - a[1]).map(([name, count]) => ({ name, count }));
}

export const pct = (part: number, whole: number) => (whole > 0 ? `${Math.round((100 * part) / whole)}%` : "–");

const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

function change(cur: number, prev: number) {
  if (!prev) return cur ? "new" : "no change";
  const d = Math.round((100 * (cur - prev)) / prev);
  return d === 0 ? "no change" : `${d > 0 ? "+" : ""}${d}% vs the period before`;
}

/** The weekly email: the numbers that matter, in the order of the funnel. */
export function weeklyReport(m: Metrics, siteUrl: string) {
  const f = m.funnel;
  const t = m.traffic;
  const mk = m.marketplace;
  const sources = groupByLabel(t.sources, (s) => s.source, (s) => s.visits).slice(0, 5);
  const leadSources = groupByLabel(m.lead_sources.landed_from, (s) => s.source, (s) => s.leads).slice(0, 5);
  const told = groupByLabel(m.lead_sources.told_us, (s) => s.source, (s) => s.leads, heardFromLabel).slice(0, 5);
  const pipeline = Object.entries(mk.pipeline)
    .map(([k, v]) => `${v} ${k.replace("_", " ")}`)
    .join(", ");

  const all: { title: string; rows: [string, string][] }[] = [
    {
      title: "Traffic",
      rows: [
        ["Visitors", `${t.visitors} (${change(t.visitors, t.visitors_prev)})`],
        ["Page views", String(t.pageviews)],
        ...sources.map((s) => [`From ${s.name}`, `${s.count} visits`] as [string, string]),
      ],
    },
    {
      title: "Funnel",
      rows: [
        ["Valuations run", String(f.valuations_run)],
        ["Valuation emails captured", `${f.valuation_leads} (${pct(f.valuation_leads, f.valuations_run)} of valuations)`],
        ["Listings submitted", String(f.listings_submitted)],
        ["Listings approved", String(f.listings_approved)],
        ["Buyer inquiries", String(f.inquiries)],
        ["Buyer applications", String(f.buyer_applications)],
        ["New accounts", String(f.signups)],
        ["Deals closed", f.deals_closed ? `${f.deals_closed} (${usd(f.volume_closed)})` : "0"],
      ],
    },
    {
      title: "Where leads came from",
      rows: [
        ...leadSources.map((s) => [`Landed from ${s.name}`, String(s.count)] as [string, string]),
        ...told.map((s) => [`Said: ${s.name}`, String(s.count)] as [string, string]),
        ...(m.lead_sources.untracked ? [["Unknown", String(m.lead_sources.untracked)] as [string, string]] : []),
      ],
    },
    {
      title: "Marketplace",
      rows: [
        ["Live listings", String(mk.live_listings)],
        ["Waiting for your review", String(mk.pending_review)],
        ["Deals in progress", pipeline || "none"],
        [
          "Listings with an inquiry within 14 days",
          mk.listings_checked ? `${mk.listings_with_inquiry_14d} of ${mk.listings_checked} (${pct(mk.listings_with_inquiry_14d, mk.listings_checked)})` : "not enough data yet",
        ],
      ],
    },
  ];
  const sections = all.filter((s) => s.rows.length > 0);

  const subject = `ViralExchange week: ${t.visitors} visitors, ${f.valuation_leads} valuation leads, ${f.listings_submitted} listings`;

  const text = [
    `Your ViralExchange numbers for the last ${m.days} days.`,
    ...sections.map((s) => `\n${s.title.toUpperCase()}\n${s.rows.map(([k, v]) => `${k}: ${v}`).join("\n")}`),
    `\nFull report: ${siteUrl}/admin/metrics`,
  ].join("\n");

  const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const table = (rows: [string, string][]) =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e3e5e8;border-radius:10px;border-collapse:separate">${rows
      .map(
        ([k, v], i) =>
          `<tr><td style="padding:9px 14px;font-size:13px;color:#6b7079;${i ? "border-top:1px solid #e3e5e8;" : ""}">${esc(k)}</td><td align="right" style="padding:9px 14px;font-size:13px;color:#101113;font-weight:500;${i ? "border-top:1px solid #e3e5e8;" : ""}">${esc(v)}</td></tr>`,
      )
      .join("")}</table>`;
  const html = `<!doctype html><html><body style="margin:0;background:#f6f7f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e3e5e8;border-radius:14px"><tr><td style="padding:28px">
<div style="font-size:13px;color:#6b7079">ViralExchange · weekly numbers</div>
<h1 style="margin:8px 0 4px;font-size:22px;font-weight:500;color:#101113;letter-spacing:-0.02em">The last ${m.days} days</h1>
${sections.map((s) => `<h2 style="margin:24px 0 10px;font-size:13px;font-weight:500;color:#101113;text-transform:uppercase;letter-spacing:0.05em">${esc(s.title)}</h2>${table(s.rows)}`).join("")}
<p style="margin:26px 0 0"><a href="${siteUrl}/admin/metrics" style="display:inline-block;background:#101113;color:#ffffff;text-decoration:none;font-size:14px;padding:10px 18px;border-radius:999px">Open the full report</a></p>
</td></tr></table></td></tr></table></body></html>`;

  return { subject, text, html };
}
