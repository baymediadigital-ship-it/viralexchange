import type { Metadata } from "next";
import ValuationClient from "./ValuationClient";

export const metadata: Metadata = {
  title: { absolute: "YouTube Channel Valuation Calculator: What's Your Channel Worth? | ViralExchange" },
  description:
    "Free YouTube channel valuation calculator. See what your monetized channel could sell for, based on monthly profit, niche and real sale multiples. No signup needed.",
  alternates: { canonical: "/valuation" },
  // Link previews (X, iMessage, WhatsApp) stay short on purpose; the long title and
  // description above are for search results.
  openGraph: {
    type: "website",
    url: "https://viralexchange.io/valuation",
    title: "What's your channel worth?",
    description: "Free valuation in under 60 seconds.",
    images: ["/logo.jpg"],
  },
  twitter: {
    card: "summary",
    title: "What's your channel worth?",
    description: "Free valuation in under 60 seconds.",
    images: ["/logo.jpg"],
  },
};

export default function ValuationPage() {
  return <ValuationClient />;
}
