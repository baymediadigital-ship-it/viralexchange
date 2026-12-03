import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { SiteNav } from "@/components/site/SiteNav";
import { SiteFooter } from "@/components/site/SiteFooter";
import { confirmAlertsAction, unsubscribeAction } from "@/lib/actions/listingAlerts";
import { lookupToken, maskEmail } from "@/lib/emailPrefs";

// Landing page for links in our emails: confirm listing alerts, or unsubscribe.
// The link only shows a button; the change happens when the button is pressed, so
// mail scanners that open links can't confirm or unsubscribe anyone.

export const metadata: Metadata = { title: "Email preferences", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Search = Promise<{ [key: string]: string | string[] | undefined }>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

export default async function EmailPage({ searchParams }: { searchParams: Search }) {
  const q = await searchParams;
  const t = one(q.t);
  const action = one(q.a) === "confirm" ? "confirm" : "unsubscribe";
  const result = one(q.r);
  const info = await lookupToken(t);

  let eyebrow = "Email preferences";
  let title: string;
  let body: string;
  let form: React.ReactNode = null;

  if (!info) {
    title = "This link has expired.";
    body = "We couldn't match it to an email address. If you still want to change what we send you, reply to any of our emails and we'll sort it out.";
  } else if (result === "err") {
    title = "That didn't work.";
    body = "Something went wrong on our side. Please try again in a minute, or reply to any of our emails and we'll do it for you.";
  } else if (action === "confirm") {
    eyebrow = "Listing alerts";
    if (info.confirmed && !info.unsubscribed) {
      title = "You're all set.";
      body = `We'll email ${maskEmail(info.email)} when a new channel is listed. Every alert has an unsubscribe link.`;
    } else {
      title = "Confirm your listing alerts.";
      body = `Press the button and we'll email ${maskEmail(info.email)} each time a new channel is listed.`;
      form = (
        <form action={confirmAlertsAction}>
          <input type="hidden" name="t" value={t} />
          <button type="submit" className={buttonVariants({ variant: "brand", size: "pill" })}>
            Confirm alerts
          </button>
        </form>
      );
    }
  } else if (info.unsubscribed) {
    title = "You're unsubscribed.";
    body = `We won't send listing alerts or valuation follow-ups to ${maskEmail(info.email)}. Emails about a listing, deal or account you have with us still come through.`;
  } else {
    title = "Unsubscribe?";
    body = `This stops listing alerts and valuation follow-ups to ${maskEmail(info.email)}. Emails about a listing, deal or account you have with us still come through.`;
    form = (
      <form action={unsubscribeAction}>
        <input type="hidden" name="t" value={t} />
        <button type="submit" className={buttonVariants({ variant: "brand", size: "pill" })}>
          Unsubscribe
        </button>
      </form>
    );
  }

  return (
    <div className="vx-page flex min-h-screen flex-col bg-vx-canvas text-vx-ink antialiased">
      <SiteNav />
      <main className="flex flex-1 items-center px-5 sm:px-6">
        <div className="vx-page-in mx-auto w-full max-w-6xl py-24 sm:py-32">
          <div className="font-mono text-[12px] tracking-[0.06em] text-vx-muted uppercase">{eyebrow}</div>
          <h1 className="mt-5 max-w-2xl text-[40px] leading-[1.05] font-normal tracking-[-0.04em] text-vx-ink sm:text-[56px]">{title}</h1>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-pretty text-vx-body">{body}</p>
          <div className="mt-8 flex flex-wrap gap-2">
            {form}
            <Link href="/listings" className={buttonVariants({ variant: form ? "ghost" : "brandOutline", size: "pill", className: form ? "text-vx-body hover:bg-vx-subtle hover:text-vx-ink" : "" })}>
              Browse listings
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
