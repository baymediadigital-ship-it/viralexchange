// Browser side of our cookieless analytics. Nothing is written to the device for
// visitors: where this visit came from is kept in memory for the current visit only
// and sent along with page views and form submissions.

type Landing = { referrerHost: string | null; utmSource: string; utmMedium: string; utmCampaign: string };

let landing: Landing | null = null;

const LIVE_HOSTS = new Set(["viralexchange.io", "www.viralexchange.io"]);

function getLanding(): Landing | null {
  if (landing || typeof window === "undefined") return landing;
  let host: string | null = null;
  try {
    host = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : null;
  } catch {}
  if (host && (host === location.hostname.replace(/^www\./, "") || host === "viralexchange.io")) host = null;
  const q = new URLSearchParams(location.search);
  landing = {
    referrerHost: host,
    utmSource: (q.get("utm_source") || q.get("ref") || "").toLowerCase().slice(0, 60),
    utmMedium: (q.get("utm_medium") || "").toLowerCase().slice(0, 60),
    utmCampaign: (q.get("utm_campaign") || "").slice(0, 80),
  };
  return landing;
}

/** Where this visit started, for lead attribution: "utm:x", "t.co", "google.com" or "direct". */
export function firstTouch(): string {
  const l = getLanding();
  if (!l) return "";
  if (l.utmSource) return `utm:${l.utmSource}`;
  return l.referrerHost ?? "direct";
}

function ignored() {
  // Only live traffic counts (not local dev or deploy previews), and the owner's
  // own browser opts out the first time it opens /admin.
  if (!LIVE_HOSTS.has(location.hostname)) return true;
  try {
    return localStorage.getItem("vx_ignore") === "1";
  } catch {
    return false;
  }
}

export function ignoreThisBrowser() {
  try {
    localStorage.setItem("vx_ignore", "1");
  } catch {}
}

export function track(name: "pageview" | "valuation_run", path?: string) {
  if (typeof window === "undefined" || ignored()) return;
  const l = getLanding();
  const body = JSON.stringify({
    n: name,
    p: path ?? location.pathname,
    r: l?.referrerHost ?? null,
    us: l?.utmSource || null,
    um: l?.utmMedium || null,
    uc: l?.utmCampaign || null,
    w: window.innerWidth,
  });
  try {
    if (navigator.sendBeacon?.("/api/t", body)) return;
  } catch {}
  fetch("/api/t", { method: "POST", body, keepalive: true }).catch(() => {});
}
