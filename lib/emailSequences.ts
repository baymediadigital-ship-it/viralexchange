// Marketing email content: the valuation report and its follow-ups, and new-listing
// alerts. Only relative imports of import-free files, because the Netlify scheduled
// function (netlify/functions/email-jobs.mts) imports this by relative path.
//
// Copy rules (CLAUDE.md): no invented numbers, no market multiples beyond what the
// valuation tool itself produced, nothing we don't actually do.

import { SITE_URL, unsubscribeUrl, type EmailContent } from "./emailLayout";
import { fmt, nicheLabel, nicheShort, usd } from "./format";

export type Email = { subject: string; content: EmailContent };

// ---------------------------------------------------------------------------
// Valuation sequence: report now, then day 3 and day 8. Stops early if they list
// the channel or unsubscribe.

export type ValuationLead = {
  channel_name: string | null;
  channel_url: string | null;
  subscribers: number | null;
  valuation_low_usd: number | null;
  valuation_high_usd: number | null;
  tier: string | null;
  confidence: string | null;
  email_token: string;
};

/** Days after the report that each follow-up goes out. Index = followup_step it sends from. */
export const FOLLOWUP_DELAYS_DAYS = [3, 5];
export const FOLLOWUP_STEPS = FOLLOWUP_DELAYS_DAYS.length;

const channelOf = (l: ValuationLead) => l.channel_name || "your channel";
const listUrl = (l: ValuationLead) => `${SITE_URL}/valuation${l.channel_url ? `?channel=${encodeURIComponent(l.channel_url)}` : ""}`;

const BUYER_CHECKS = [
  { title: "What did the last 90 days look like?", body: "The price is based on recent numbers, not your best month ever. Have the month-by-month trend ready, with any dip explained." },
  { title: "Can I see the analytics live?", body: "Screenshots can be edited, so serious buyers won't pay on them. Be ready to show revenue and traffic in YouTube Studio on a screen share." },
  { title: "Where do the views come from?", body: "Search and suggested traffic tend to last. One outside spike doesn't." },
  { title: "Does it depend on you?", body: "If the audience is there for your face or voice, it may leave when you do. Know who writes, edits and voices it, and how it hands over." },
  { title: "Any strikes or policy problems?", body: "A surprise in due diligence is the fastest way to lose a deal. Buyers forgive problems. They don't forgive surprises." },
];

/** Sent straight away when someone unlocks a valuation. */
export function valuationReport(l: ValuationLead): Email {
  const range = l.valuation_low_usd && l.valuation_high_usd ? `${usd(l.valuation_low_usd)} – ${usd(l.valuation_high_usd)}` : "—";
  return {
    subject: `Your valuation: ${channelOf(l)}`,
    content: {
      heading: `${channelOf(l)}: ${range}`,
      paragraphs: ["Here's a copy of the valuation you ran on ViralExchange."],
      rows: [
        ["Estimated value", range],
        ["Confidence", l.confidence || "—"],
        ["Revenue tier", l.tier || "—"],
        ["Subscribers", fmt(l.subscribers)],
      ],
      after: [
        "This is an estimate. The actual sale price depends on the buyer and on due diligence: mostly the last 90 days of revenue, where the views come from, and whether the channel runs without you.",
        "If you'd like to sell, listing is free and you only pay commission when it sells. Reply to this email with any questions.",
      ],
      cta: { label: "List my channel", href: listUrl(l) },
      unsubscribeUrl: unsubscribeUrl(l.email_token),
    },
  };
}

/** Follow-up `step` (0 = first follow-up). */
export function valuationFollowup(step: number, l: ValuationLead): Email | null {
  const ch = channelOf(l);
  if (step === 0) {
    return {
      subject: `What buyers will ask about ${ch}`,
      content: {
        heading: "What buyers check before they pay",
        paragraphs: [
          `A few days ago you valued ${ch}. Whether you sell now or later, these are the questions every serious buyer asks, and what to have ready for each.`,
        ],
        items: BUYER_CHECKS,
        after: ["Have these ready and a deal moves a lot faster."],
        cta: { label: "See how selling works", href: `${SITE_URL}/guides` },
        unsubscribeUrl: unsubscribeUrl(l.email_token),
      },
    };
  }
  if (step === 1) {
    return {
      subject: `Thinking of selling ${ch}?`,
      content: {
        heading: `Thinking of selling ${ch}?`,
        paragraphs: ["If you're weighing it up, here's how it works with us:"],
        items: [
          { title: "List it free", body: "No upfront fees. You only pay commission when it sells." },
          { title: "We review it", body: "Our team checks every channel before it goes to buyers, usually within 24 hours." },
          { title: "Your channel stays private", body: "Buyers see the niche and the numbers. The name and link are shared only with buyers we've verified." },
          { title: "Escrow on every deal", body: "The buyer's money is held by a third-party escrow service until the channel has been handed over." },
        ],
        after: ["Not ready yet? That's fine. Reply to this email and tell us what's holding you back.", "This is the last email we'll send about this valuation."],
        cta: { label: "List my channel", href: listUrl(l) },
        unsubscribeUrl: unsubscribeUrl(l.email_token),
      },
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// New-listing alerts

/** Niche groups buyers can pick. A listing matches a group if its niche text has one of the words. */
export const ALERT_NICHES = [
  { key: "finance", label: "Finance & business", words: ["finance", "business", "money", "crypto", "invest", "stock", "real estate", "economy", "trading"] },
  { key: "tech", label: "Tech & AI", words: ["tech", "ai", "gadget", "software", "computer", "phone", "coding", "programming"] },
  { key: "entertainment", label: "Entertainment", words: ["entertainment", "movie", "film", "recap", "anime", "tv", "celebrity", "comedy", "music", "story", "stories", "reaction"] },
  { key: "education", label: "Education & facts", words: ["education", "history", "science", "learn", "documentary", "explain", "facts", "space", "psychology"] },
  { key: "gaming", label: "Gaming", words: ["gaming", "game", "minecraft", "roblox", "fortnite", "gta"] },
  { key: "health", label: "Health & fitness", words: ["health", "fitness", "workout", "nutrition", "diet", "wellness", "medical"] },
  { key: "lifestyle", label: "Lifestyle", words: ["lifestyle", "vlog", "travel", "fashion", "beauty", "food", "cooking", "diy", "home", "pets", "animals", "cars"] },
] as const;

export const ALERT_NICHE_KEYS: readonly string[] = ALERT_NICHES.map((n) => n.key);

// Word starts (so "game" matches "games"); short words like "ai" and "tv" must match whole.
const hasWord = (text: string, w: string) => new RegExp(`(^|[^a-z])${w}${w.length <= 3 ? "($|[^a-z])" : ""}`).test(text);

/** Niche group keys a listing belongs to ("other" when none fits). */
export function listingNicheKeys(niche: string | null, subNiche: string | null): string[] {
  const text = `${niche || ""} ${subNiche || ""}`.toLowerCase();
  const keys = ALERT_NICHES.filter((n) => n.words.some((w) => hasWord(text, w))).map((n) => n.key);
  return keys.length ? keys : ["other"];
}

/** Does a subscriber who picked `niches` (empty = all) want this listing? */
export const wantsListing = (niches: string[], listingKeys: string[]) => niches.length === 0 || niches.some((n) => listingKeys.includes(n));

export type AlertListing = {
  niche: string | null;
  sub_niche: string | null;
  subscribers: number | null;
  monthly_views: number | null;
  asking_price_usd: number | null;
  verified_monthly_revenue_usd: number | null;
};

const listingsUrl = `${SITE_URL}/listings?utm_source=email&utm_medium=alert&utm_campaign=new_listing`;

export function listingAlert(l: AlertListing, token: string): Email {
  const label = `Verified ${nicheShort(l.niche)} channel`;
  const rows: [string, string][] = [
    ["Niche", nicheLabel(l.niche) + (l.sub_niche ? ` · ${l.sub_niche}` : "")],
    ["Subscribers", fmt(l.subscribers)],
    ["Monthly views", fmt(l.monthly_views)],
    ...(l.verified_monthly_revenue_usd ? ([["Revenue / mo (verified)", usd(l.verified_monthly_revenue_usd)]] as [string, string][]) : []),
    ["Asking price", l.asking_price_usd ? usd(l.asking_price_usd) : "Open to offers"],
  ];
  return {
    subject: `Just listed: ${label}${l.asking_price_usd ? `, ${usd(l.asking_price_usd)}` : ""}`,
    content: {
      heading: `Just listed: ${label}`,
      paragraphs: ["A new channel just passed our review and is now open to buyers."],
      rows,
      after: ["The channel name and link are shared once you're verified and have signed an NDA. Every deal closes through escrow."],
      cta: { label: "View listing", href: listingsUrl },
      unsubscribeUrl: unsubscribeUrl(token),
    },
  };
}

/** Double opt-in: sent on sign-up. Nothing else goes out until they confirm. */
export function alertConfirm(token: string, niches: string[]): Email {
  const picked = ALERT_NICHES.filter((n) => niches.includes(n.key)).map((n) => n.label);
  return {
    subject: "Confirm your ViralExchange listing alerts",
    content: {
      heading: "Confirm your listing alerts",
      paragraphs: [
        `You asked to be emailed when a new channel is listed${picked.length ? ` in ${picked.join(", ")}` : ""}. Confirm and you'll get one email per new listing, nothing else.`,
        "Didn't ask for this? Ignore this email and you won't hear from us.",
      ],
      cta: { label: "Confirm alerts", href: `${SITE_URL}/email?t=${encodeURIComponent(token)}&a=confirm` },
    },
  };
}
