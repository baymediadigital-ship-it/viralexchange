import { createPublicClient } from "@/lib/supabase/public";

// Receives page views from components/site/Analytics.tsx. The visitor's IP and
// browser are passed to track_event(), which hashes them with a salt that rotates
// daily and stores only the hash (see supabase/migrations/0009_metrics.sql).

const BOTS = /bot|crawl|spider|slurp|preview|headless|lighthouse|pingdom|uptime|monitor|facebookexternalhit|embedly|curl|wget|python|go-http|axios|node-fetch|okhttp/i;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");

function country(req: Request) {
  const geo = req.headers.get("x-nf-geo");
  if (geo) {
    try {
      return str(JSON.parse(Buffer.from(geo, "base64").toString("utf8"))?.country?.code, 2);
    } catch {}
  }
  return str(req.headers.get("x-country"), 2);
}

export async function POST(req: Request) {
  const done = new Response(null, { status: 204 });
  const ua = req.headers.get("user-agent") || "";
  if (!ua || BOTS.test(ua)) return done;

  // Only our own pages send these.
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(req.url).host) return done;

  let b: Record<string, unknown>;
  try {
    b = JSON.parse(await req.text());
  } catch {
    return done;
  }
  const name = b.n === "valuation_run" ? "valuation_run" : b.n === "pageview" ? "pageview" : null;
  const path = str(b.p, 300);
  if (!name || !path.startsWith("/")) return done;

  const width = typeof b.w === "number" ? b.w : 0;
  const device = /iPad|Tablet/i.test(ua) ? "tablet" : /Mobi|Android|iPhone/i.test(ua) || (width > 0 && width < 640) ? "mobile" : "desktop";
  const ip = req.headers.get("x-nf-client-connection-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "";

  const { error } = await createPublicClient().rpc("track_event", {
    p_name: name,
    p_path: path,
    p_referrer_host: str(b.r, 120),
    p_utm_source: str(b.us, 60),
    p_utm_medium: str(b.um, 60),
    p_utm_campaign: str(b.uc, 80),
    p_device: device,
    p_country: country(req),
    p_ip: ip,
    p_ua: ua,
  });
  if (error) console.error("track_event failed:", error.message);
  return done;
}
