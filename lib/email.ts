// Transactional email via Resend (replaces the old Google Apps Script mailer).
// No-op until RESEND_API_KEY is set, and never throws: an email failure must
// never fail the submission that triggered it.

import { fmt, nicheShort, usd } from "@/lib/format";
import { SITE_URL, isEmail, render, unsubscribeHeaders } from "@/lib/emailLayout";
import { alertConfirm, valuationReport, type Email, type ValuationLead } from "@/lib/emailSequences";

export { isEmail };

const FROM = process.env.EMAIL_FROM || "ViralExchange <deals@viralexchange.io>";
const ADMIN = process.env.ADMIN_EMAIL || "deals@viralexchange.io";

type Mail = { to: string | string[]; subject: string; text: string; html: string; replyTo?: string; headers?: Record<string, string> };

async function send(mail: Mail) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: Array.isArray(mail.to) ? mail.to : [mail.to],
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        ...(mail.replyTo ? { reply_to: mail.replyTo } : {}),
        ...(mail.headers ? { headers: mail.headers } : {}),
      }),
    });
    if (!res.ok) console.error("email send failed:", res.status, await res.text().catch(() => ""));
  } catch (e) {
    console.error("email send failed:", e);
  }
}

type ListingMail = {
  channel_name: string;
  channel_url?: string | null;
  niche?: string | null;
  subscribers?: number | null;
  asking_price_usd?: number | null;
  seller_contact_name?: string | null;
  seller_contact_email?: string | null;
  seller_notes?: string | null;
};

/** Seller confirmation + a copy to the admin inbox when a channel is submitted. */
export async function emailListingSubmitted(l: ListingMail, sellerEmail: string | null) {
  const asking = l.asking_price_usd ? usd(Number(l.asking_price_usd)) : "Not set";
  if (isEmail(sellerEmail)) {
    const heading = `We've got ${l.channel_name}`;
    const paragraphs = [
      `Thanks${l.seller_contact_name ? `, ${l.seller_contact_name}` : ""}. Your channel is in our review queue. We check every channel within 24 hours, then show it to verified buyers with the name kept private.`,
      "You can follow its status, and change your asking price, from your account.",
    ];
    const rows: [string, string][] = [
      ["Channel", l.channel_name],
      ["Asking price", asking],
      ["Status", "Under review"],
    ];
    await send({
      to: sellerEmail,
      replyTo: ADMIN,
      subject: `We've received ${l.channel_name}`,
      ...render({ heading, paragraphs, rows, cta: { label: "View my listing", href: `${SITE_URL}/account` } }),
    });
  }
  const adminRows: [string, string][] = [
    ["Channel", l.channel_name],
    ["Niche", l.niche || "—"],
    ["Subscribers", l.subscribers ? l.subscribers.toLocaleString() : "—"],
    ["Asking", asking],
    ["Seller", [l.seller_contact_name, l.seller_contact_email, sellerEmail].filter(Boolean).join(" · ") || "—"],
    ["Link", l.channel_url || "—"],
    ...(l.seller_notes ? ([["Seller notes", l.seller_notes]] as [string, string][]) : []),
  ];
  await send({
    to: ADMIN,
    ...(isEmail(sellerEmail) ? { replyTo: sellerEmail } : {}),
    subject: `New listing to review: ${l.channel_name}`,
    ...render({ heading: "New listing to review", paragraphs: [], rows: adminRows, cta: { label: "Review in admin", href: `${SITE_URL}/admin` } }),
  });
}

/** Tells the seller their listing was approved or not. */
export async function emailListingDecision(l: ListingMail, sellerEmail: string | null, decision: "approved" | "rejected") {
  if (!isEmail(sellerEmail)) return;
  const approved = decision === "approved";
  const heading = approved ? `${l.channel_name} is live` : `About ${l.channel_name}`;
  const paragraphs = approved
    ? [
        "Good news: your channel passed review and is now listed for verified buyers. The channel name stays private until a buyer is serious and has signed an NDA.",
        "We'll reach out when an offer is worth considering. You can change your asking price from your account at any time.",
      ]
    : [
        "Thanks for submitting your channel. We've reviewed it and can't list it right now.",
        "This is usually about monetization status, channel age or recent performance. Reply to this email if you'd like to know more, or submit again once things change.",
      ];
  await send({
    to: sellerEmail,
    replyTo: ADMIN,
    subject: approved ? `Your listing is live: ${l.channel_name}` : `Your ViralExchange listing: ${l.channel_name}`,
    ...render({ heading, paragraphs, cta: { label: approved ? "View my listing" : "Go to my account", href: `${SITE_URL}/account` } }),
  });
}

/** Applicant confirmation + a copy to the admin inbox for acquisition applications. */
export async function emailAcquisitionApplication(a: {
  name: string;
  email: string;
  contact?: string | null;
  budgetLabel: string;
  niche: string;
  experience: string;
  goals?: string | null;
}) {
  const heading = `Thanks, ${a.name}`;
  const paragraphs = [
    "We've received your application to acquire a channel. We review every application within 24 hours and will reach out to talk through what you're looking for.",
    "Every acquisition closes through escrow, and your money doesn't move until the channel transfer is complete.",
  ];
  const rows: [string, string][] = [
    ["Budget", a.budgetLabel],
    ["Preferred niche", a.niche],
    ["Experience", a.experience],
  ];
  if (isEmail(a.email)) {
    await send({
      to: a.email,
      replyTo: ADMIN,
      subject: "We've received your application",
      ...render({ heading, paragraphs, rows }),
    });
  }
  const adminRows: [string, string][] = [
    ["Name", a.name],
    ["Email", a.email],
    ["Contact", a.contact || "—"],
    ...rows,
    ["Goals", a.goals || "—"],
  ];
  await send({
    to: ADMIN,
    ...(isEmail(a.email) ? { replyTo: a.email } : {}),
    subject: `New acquisition application: ${a.name} (${a.budgetLabel})`,
    ...render({ heading: "New acquisition application", paragraphs: [], rows: adminRows }),
  });
}

/** Buyer confirmation + admin notification when someone expresses interest in a listing. */
export async function emailListingInquiry(i: {
  listing: { id: string; niche: string | null; subscribers: number | null; monthly_views: number | null; asking_price_usd: number | null };
  name: string;
  email: string;
  budget: string | null;
  message: string | null;
}) {
  const label = `Verified ${nicheShort(i.listing.niche)} channel`;
  const rows: [string, string][] = [
    ["Listing", label],
    ["Subscribers", i.listing.subscribers ? fmt(i.listing.subscribers) : "—"],
    ["Asking", i.listing.asking_price_usd ? usd(Number(i.listing.asking_price_usd)) : "Open to offers"],
  ];
  const heading = `Thanks, ${i.name}`;
  const paragraphs = [
    `We've got your interest in the ${label}. We'll be in touch within 24 hours.`,
    "Next, we'll confirm who you are and ask you to sign an NDA. Then we share the channel name, link and full analytics. Every deal closes through escrow.",
  ];
  await send({
    to: i.email,
    replyTo: ADMIN,
    subject: `Your interest in the ${label}`,
    ...render({ heading, paragraphs, rows }),
  });
  const adminRows: [string, string][] = [
    ...rows,
    ["Monthly views", i.listing.monthly_views ? fmt(i.listing.monthly_views) : "—"],
    ["Listing ID", i.listing.id],
    ["Buyer", i.name],
    ["Email", i.email],
    ["Budget", i.budget || "—"],
    ["Message", i.message || "—"],
  ];
  await send({
    to: ADMIN,
    replyTo: i.email,
    subject: `New buyer interest: ${label} (${i.name})`,
    ...render({ heading: "New buyer interest", paragraphs: [], rows: adminRows, cta: { label: "Open admin", href: `${SITE_URL}/admin` } }),
  });
}

/** Marketing email with an unsubscribe header and link. Replies go to the deals inbox. */
async function sendMarketing(to: string, token: string, e: Email) {
  await send({ to, replyTo: ADMIN, subject: e.subject, ...render(e.content), headers: unsubscribeHeaders(token) });
}

/** The copy of their valuation we promise on the valuation page. */
export async function emailValuationReport(to: string, lead: ValuationLead) {
  if (!isEmail(to)) return;
  await sendMarketing(to, lead.email_token, valuationReport(lead));
}

/** Double opt-in for new-listing alerts. */
export async function emailAlertConfirm(to: string, token: string, niches: string[]) {
  if (!isEmail(to)) return;
  const e = alertConfirm(token, niches);
  await send({ to, replyTo: ADMIN, subject: e.subject, ...render(e.content) });
}
