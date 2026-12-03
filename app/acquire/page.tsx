import type { Metadata } from "next";
import AcquireClient from "./AcquireClient";
import { SHARE_IMAGE } from "@/lib/shareImage";

export const metadata: Metadata = {
  title: { absolute: "Buy a YouTube Channel: Vetted, Monetized Channels | ViralExchange" },
  description:
    "Buy a monetized YouTube channel without the guesswork. Tell us your budget and niche and we bring you vetted channels, verified stats and escrow-protected deals.",
  alternates: { canonical: "/acquire" },
  openGraph: {
    type: "website",
    url: "https://viralexchange.io/acquire",
    title: "Buy a Monetized YouTube Channel | ViralExchange",
    description:
      "Buy a monetized YouTube channel without the guesswork. Tell us your budget and niche and we bring you vetted channels, verified stats and escrow-protected deals.",
    images: [SHARE_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: "Buy a Monetized YouTube Channel | ViralExchange",
    description:
      "Buy a monetized YouTube channel without the guesswork. Tell us your budget and niche and we bring you vetted channels, verified stats and escrow-protected deals.",
    images: [SHARE_IMAGE],
  },
};

export default function AcquirePage() {
  return <AcquireClient />;
}
