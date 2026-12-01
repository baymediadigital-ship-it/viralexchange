import { NextRequest, NextResponse } from "next/server";
import { parseYouTubeURL, type ParsedYouTubeRef } from "@/lib/format";

// Public channel stats for the sell form and valuation tool. The YouTube key stays
// on the server. Quota is 10,000 units a day, so lookups go through channels.list
// (1 unit) wherever possible; search.list (100 units) is only a last resort for
// old /c/ custom URLs. Results are cached for 6 hours.

const API_KEY = process.env.YOUTUBE_API_KEY;
const API = "https://www.googleapis.com/youtube/v3";
const CACHE = { next: { revalidate: 6 * 60 * 60 } };

type Channel = {
  id: string;
  snippet: { title: string; customUrl?: string; publishedAt?: string; thumbnails?: Record<string, { url: string }> };
  statistics: { subscriberCount?: string; videoCount?: string; viewCount?: string };
};

async function channels(query: string): Promise<Channel | null> {
  const res = await fetch(`${API}/channels?part=snippet,statistics&${query}&key=${API_KEY}`, CACHE);
  const data = await res.json();
  if (data.error) throw new Error(`channels.list: ${data.error.message}`);
  return data.items?.[0] ?? null;
}

async function findChannel(ref: ParsedYouTubeRef): Promise<Channel | null> {
  const v = encodeURIComponent(ref.value);
  if (ref.type === "id") return channels(`id=${v}`);
  if (ref.type === "user") return (await channels(`forUsername=${v}`)) ?? channels(`forHandle=${v}`);
  const byHandle = await channels(`forHandle=${v}`);
  if (byHandle || ref.type === "handle") return byHandle;

  // Old /c/ URLs and bare names that aren't handles: one search, then the channel.
  const res = await fetch(`${API}/search?part=snippet&type=channel&q=${v}&maxResults=1&key=${API_KEY}`, CACHE);
  const data = await res.json();
  if (data.error) throw new Error(`search.list: ${data.error.message}`);
  const id = data.items?.[0]?.snippet?.channelId;
  return id ? channels(`id=${encodeURIComponent(id)}`) : null;
}

/** Only our own pages may call this. Browsers mark cross-site requests; requests with no marks (older browsers) are allowed. */
function fromOtherSite(req: NextRequest): boolean {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin" && site !== "same-site" && site !== "none") return true;
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host !== req.nextUrl.host;
    } catch {
      return true;
    }
  }
  return false;
}

export async function GET(request: NextRequest) {
  if (fromOtherSite(request)) return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  const url = request.nextUrl.searchParams.get("url");
  if (!url || url.length > 300) return NextResponse.json({ error: "Missing url parameter." }, { status: 400 });
  if (!API_KEY) return NextResponse.json({ error: "YouTube API is not configured." }, { status: 500 });

  try {
    const ch = await findChannel(parseYouTubeURL(url));
    if (!ch) return NextResponse.json({ error: "Channel not found." }, { status: 404 });

    const { snippet: s, statistics: st } = ch;
    const subscribers = parseInt(st.subscriberCount || "0");
    const videos = parseInt(st.videoCount || "0");
    const views = parseInt(st.viewCount || "0");
    const avgViewsPerVideo = videos > 0 ? Math.round(views / videos) : 0;
    const engagementPct = subscribers > 0 ? (avgViewsPerVideo / subscribers) * 100 : 0;
    const createdAt = s.publishedAt ? new Date(s.publishedAt) : null;
    const ageMonths = createdAt
      ? Math.max(1, Math.round((Date.now() - createdAt.getTime()) / (1000 * 60 * 60 * 24 * 30.44)))
      : null;
    const estimatedMonthlyViews = ageMonths && views ? Math.round(views / ageMonths) : null;

    return NextResponse.json({
      channelId: ch.id,
      name: s.title,
      handle: s.customUrl || null,
      thumbnail: s.thumbnails?.high?.url || s.thumbnails?.default?.url || null,
      subscribers,
      videos,
      views,
      avgViewsPerVideo,
      engagementPct,
      ageMonths,
      estimatedMonthlyViews,
      createdAt: createdAt?.toISOString().split("T")[0] || null,
    });
  } catch (e) {
    // Log the details for us; don't echo Google's error text to the public.
    console.error("channel-stats failed:", (e as Error).message);
    return NextResponse.json({ error: "Couldn't load that channel right now. Try again in a minute." }, { status: 502 });
  }
}
