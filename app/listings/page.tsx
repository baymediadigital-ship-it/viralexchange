import type { Metadata } from "next";
import ListingsClient from "./ListingsClient";
import { getPublicListings } from "@/lib/publicData";
import { SHARE_IMAGE } from "@/lib/shareImage";

// Rendered on the server so search engines see the listings; refreshed every minute
// and immediately when an admin approves or changes a listing.
export const revalidate = 60;

export const metadata: Metadata = {
  title: { absolute: "YouTube Channels for Sale: Verified & Monetized | ViralExchange" },
  description:
    "Browse verified, monetized YouTube channels for sale. Filter by niche, subscribers and asking price. Stats come from YouTube and every deal closes through escrow.",
  alternates: { canonical: "/listings" },
  // Link previews stay short on purpose; the long title and description are for search.
  openGraph: {
    type: "website",
    url: "https://viralexchange.io/listings",
    title: "YouTube channels for sale",
    description: "Every one checked first.",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "YouTube channels for sale",
    description: "Every one checked first.",
    images: [SHARE_IMAGE],
  },
};

export default async function ListingsPage() {
  const res = await getPublicListings();
  return <ListingsClient listings={res?.rows ?? []} failed={!res} />;
}
