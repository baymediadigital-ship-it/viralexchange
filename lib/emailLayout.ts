// The one email layout, as HTML and plain text. Import-free on purpose: the Netlify
// scheduled function (netlify/functions/email-jobs.mts) imports it by relative path.

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://viralexchange.io";

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const isEmail = (s: string | null | undefined): s is string => Boolean(s && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim()));

// Dark mode for mail apps that honour prefers-color-scheme (Apple Mail, Outlook
// for Mac, Hey). Inline styles stay the light default everywhere else; Gmail's
// apps ignore this and auto-invert instead. Colors match the site's dark theme.
const DARK_STYLES = `<style>
:root{color-scheme:light dark;supported-color-schemes:light dark}
@media (prefers-color-scheme: dark){
.vx-bg{background:#101113!important}
.vx-card{background:#16181b!important;border-color:#26292e!important}
.vx-h,.vx-wm,.vx-v,.vx-it{color:#eceef0!important}
.vx-p{color:#a9adb5!important}
.vx-k,.vx-foot,.vx-foot a{color:#8a9099!important}
.vx-rows,.vx-rows td{border-color:#26292e!important}
.vx-btn{background:#eceef0!important;color:#101113!important}
}
</style>`;

export type EmailContent = {
  heading: string;
  paragraphs: string[];
  /** Label/value detail rows in a bordered table. */
  rows?: [string, string][];
  /** Short titled points, e.g. what buyers check. */
  items?: { title: string; body: string }[];
  /** Paragraphs after the rows/items, before the button. */
  after?: string[];
  cta?: { label: string; href: string };
  /** Marketing email only: adds an unsubscribe line to the footer. */
  unsubscribeUrl?: string;
};

const para = (p: string) => `<p class="vx-p" style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#4a4f57">${esc(p)}</p>`;

/** One plain, on-brand layout: heading, paragraphs, optional rows, points and a button. */
export function layout(c: EmailContent) {
  const rows = c.rows?.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="vx-rows" style="margin:20px 0;border:1px solid #e3e5e8;border-radius:10px;border-collapse:separate">${c.rows
        .map(
          ([k, v], i) =>
            `<tr><td class="vx-k" style="padding:10px 14px;font-size:13px;color:#6b717a;${i ? "border-top:1px solid #e3e5e8;" : ""}">${esc(k)}</td><td class="vx-v" style="padding:10px 14px;font-size:14px;color:#1b1d21;text-align:right;${i ? "border-top:1px solid #e3e5e8;" : ""}">${esc(v)}</td></tr>`,
        )
        .join("")}</table>`
    : "";
  const items = c.items?.length
    ? `<div style="margin:20px 0">${c.items
        .map(
          (it) =>
            `<p class="vx-p" style="margin:0 0 14px;font-size:15px;line-height:1.6;color:#4a4f57"><strong class="vx-it" style="font-weight:600;color:#1b1d21">${esc(it.title)}</strong><br>${esc(it.body)}</p>`,
        )
        .join("")}</div>`
    : "";
  const cta = c.cta
    ? `<p style="margin:24px 0 0"><a class="vx-btn" href="${esc(c.cta.href)}" style="display:inline-block;background:#1b1d21;color:#ffffff;text-decoration:none;font-size:14px;padding:11px 18px;border-radius:7px">${esc(c.cta.label)}</a></p>`
    : "";
  const unsub = c.unsubscribeUrl ? `<br><a href="${esc(c.unsubscribeUrl)}" style="color:#a3a8af">Unsubscribe</a> from these emails.` : "";
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark">${DARK_STYLES}</head><body class="vx-bg" style="margin:0;background:#f7f7f8;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td style="padding:0 4px 16px"><img src="${SITE_URL}/logo.jpg" width="28" height="28" alt="" style="border-radius:7px;vertical-align:middle"> <span class="vx-wm" style="font-size:15px;color:#1b1d21;vertical-align:middle;margin-left:6px">ViralExchange</span></td></tr>
<tr><td class="vx-card" style="background:#ffffff;border:1px solid #e3e5e8;border-radius:12px;padding:28px">
<h1 class="vx-h" style="margin:0 0 12px;font-size:21px;font-weight:500;letter-spacing:-0.02em;color:#1b1d21">${esc(c.heading)}</h1>
${c.paragraphs.map(para).join("")}
${rows}${items}${(c.after || []).map(para).join("")}${cta}
</td></tr>
<tr><td class="vx-foot" style="padding:16px 4px;font-size:12px;line-height:1.5;color:#a3a8af">ViralExchange · Every deal closes through escrow · <a href="${SITE_URL}" style="color:#a3a8af">viralexchange.io</a><br>We will never ask you to send money or login details by email.${unsub}</td></tr>
</table></td></tr></table></body></html>`;
}

/** The same content as plain text. */
export function plain(c: EmailContent) {
  return [
    c.heading,
    "",
    ...c.paragraphs,
    ...(c.rows?.length ? ["", ...c.rows.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(c.items?.length ? ["", ...c.items.flatMap((it) => [it.title, it.body, ""])] : []),
    ...(c.after?.length ? ["", ...c.after] : []),
    ...(c.cta ? ["", `${c.cta.label}: ${c.cta.href}`] : []),
    "",
    "ViralExchange · viralexchange.io",
    ...(c.unsubscribeUrl ? [`Unsubscribe: ${c.unsubscribeUrl}`] : []),
  ].join("\n");
}

/** Both versions, ready to spread into a send call. */
export const render = (c: EmailContent) => ({ html: layout(c), text: plain(c) });

/** Link that unsubscribes the address behind a token (a page with a button, so link scanners can't trigger it). */
export const unsubscribeUrl = (token: string) => `${SITE_URL}/email?t=${encodeURIComponent(token)}&a=unsubscribe`;

/** Headers so mail apps show their own "Unsubscribe" button (RFC 8058 one-click). */
export const unsubscribeHeaders = (token: string) => ({
  "List-Unsubscribe": `<${SITE_URL}/api/unsubscribe?t=${encodeURIComponent(token)}>`,
  "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
});
