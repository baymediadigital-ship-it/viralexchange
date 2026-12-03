import type { Metadata } from "next";
import HomeClient, { type HomeData } from "./HomeClient";
import { FAQ } from "@/lib/faq";
import { JsonLd, faqJsonLd } from "@/lib/seo";
import { getDealTotals, getPipeline, getPublicListings } from "@/lib/publicData";
import { SHARE_IMAGE } from "@/lib/shareImage";

// Rebuilt at most once a minute, so new deals and listings show up quickly
// while the page is still served as fast, cached HTML.
export const revalidate = 60;

const title = "Buy & Sell YouTube Channels Safely | ViralExchange";
const description =
  "Buy or sell a monetized YouTube channel through escrow. Verified buyers, private listings and a public record of real sales. Free channel valuation.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  // Link previews stay short on purpose; the long title and description are for search.
  openGraph: { type: "website", url: "https://viralexchange.io/", title: "Buy and sell YouTube channels", description: "Every deal through escrow.", images: [SHARE_IMAGE] },
  twitter: { card: "summary_large_image", title: "Buy and sell YouTube channels", description: "Every deal through escrow.", images: [SHARE_IMAGE] },
};

export default async function Home() {
  const [pipeline, listings, totals] = await Promise.all([getPipeline(), getPublicListings(3), getDealTotals()]);
  const data: HomeData = {
    pipeline: pipeline as HomeData["pipeline"],
    listings: listings?.rows ?? [],
    listedCount: listings?.count ?? 0,
    totals,
  };
  return (
    <>
      <JsonLd data={faqJsonLd(FAQ)} />
      <HomeClient data={data} />
    </>
  );
}
