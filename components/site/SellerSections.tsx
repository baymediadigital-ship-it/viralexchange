"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Check } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Two seller-education sections for the homepage. The wording comes from our
// Thread Library and guides (lib/guides.ts); keep it to things we can stand behind.

const FACTORS = [
  {
    title: "Monetized for 6+ months",
    why: "A longer earnings history is easier for a buyer to trust. Channels monetized for under six months are valued more cautiously.",
  },
  {
    title: "Revenue steady or growing",
    why: "Buyers read the last 90 days, not your best month. Three months of decline is a big discount.",
  },
  {
    title: "No strikes or policy issues",
    why: "Active strikes put the whole channel at risk, and most buyers walk away.",
  },
  {
    title: "Content you own",
    why: "Videos built on footage you don't own can get the channel demonetized. Buyers check.",
  },
  {
    title: "Not carried by one video",
    why: "If most of the revenue comes from a single upload, buyers see a spike, not a business.",
  },
  {
    title: "Earns mostly from long-form",
    why: "Shorts pay a fraction of long-form, and a Shorts-heavy channel is valued accordingly.",
  },
  {
    title: "Doesn't depend on your face or voice",
    why: "A faceless format hands over cleanly and the audience stays. With a personality channel, the audience often leaves with the owner.",
  },
  {
    title: "Views come from search and suggested",
    why: "Search and suggested traffic tend to last. Traffic from one outside spike doesn't.",
  },
];

function verdict(n: number) {
  if (n === 0) return "Tick what's true for your channel to see where you stand.";
  if (n <= 3) return "Buyers will price in a lot of risk. Know your real number before you decide, and fix what you can before you list.";
  if (n <= 6) return "Sellable. Buyers will discount for what's missing, so it pays to know your number first.";
  return "This is what buyers look for. Find out what it's worth.";
}

/** "What moves your price": tick what's true, see where you stand. */
export function PriceChecklist() {
  const [on, setOn] = useState<boolean[]>(() => FACTORS.map(() => false));
  const n = on.filter(Boolean).length;

  return (
    <div className="vx-reveal grid gap-6 lg:grid-cols-[0.8fr_1.2fr] lg:items-start lg:gap-10">
      {/* After the list on phones (the result comes once they've ticked), beside it on desktop. */}
      <div className="order-last rounded-xl border border-vx-line bg-vx-surface p-6 lg:sticky lg:top-28 lg:order-first">
        <div className="text-[13px] text-vx-muted">In your favour</div>
        <div className="mt-2 text-[44px] leading-none tracking-[-0.04em] text-vx-ink tabular-nums" aria-live="polite">
          {n}
          <span className="text-vx-faint">/{FACTORS.length}</span>
        </div>
        <div className="mt-5 flex gap-1" aria-hidden>
          {FACTORS.map((_, i) => (
            <span key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors duration-300", i < n ? "bg-vx-accent" : "bg-vx-subtle")} />
          ))}
        </div>
        <p className="mt-5 min-h-[4.5em] text-[14px] leading-relaxed text-pretty text-vx-body">{verdict(n)}</p>
        <Link href="/valuation" className={buttonVariants({ variant: "brand", size: "pill", className: "mt-5 w-full" })}>
          Get your free valuation <ArrowUpRight aria-hidden />
        </Link>
        <p className="mt-3 text-center text-[12px] text-vx-muted">Free, about a minute, no account needed.</p>
      </div>

      <ul className="flex flex-col gap-2.5">
        {FACTORS.map((f, i) => (
          <li key={f.title}>
            <label
              className={cn(
                "flex cursor-pointer gap-4 rounded-xl border bg-vx-surface p-4 transition-colors duration-200 sm:p-5",
                on[i] ? "border-vx-accent/50" : "border-vx-line hover:border-vx-line-strong",
              )}
            >
              <input
                type="checkbox"
                className="peer sr-only"
                checked={on[i]}
                onChange={() => setOn((prev) => prev.map((v, j) => (j === i ? !v : v)))}
              />
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-md border transition-colors duration-200 peer-focus-visible:ring-3 peer-focus-visible:ring-vx-ink/15",
                  on[i] ? "border-vx-accent bg-vx-accent text-vx-on-accent" : "border-vx-line-strong",
                )}
              >
                {on[i] && <Check className="size-3.5" strokeWidth={3} />}
              </span>
              <span className="flex-1">
                <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                  <span className="text-[15px] text-vx-ink">{f.title}</span>
                  <span className={cn("text-[12px]", on[i] ? "text-vx-green" : "text-vx-muted")}>{on[i] ? "In your favour" : "Worth fixing first"}</span>
                </span>
                <span className="mt-1 block text-[14px] leading-relaxed text-vx-body">{f.why}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

const QUESTIONS = [
  {
    q: "Why are you selling?",
    why: "It's the first question on almost every call. Buyers want to know the channel isn't about to fall off a cliff.",
    ready: "An honest answer. Burnout, a new job or a new project are reasons buyers understand.",
  },
  {
    q: "What did the last 90 days look like?",
    why: "The price is based on recent numbers, not your best month ever.",
    ready: "The month-by-month trend, with any dip explained before a buyer finds it.",
  },
  {
    q: "Can I see the analytics live?",
    why: "Screenshots can be edited. Serious buyers won't pay on them.",
    ready: "Be ready to show revenue and traffic live in YouTube Studio, on a screen share.",
  },
  {
    q: "Where do the views come from?",
    why: "Search and suggested traffic tend to last. One outside spike doesn't.",
    ready: "Your traffic sources, and which videos keep earning month after month.",
  },
  {
    q: "Does it depend on you?",
    why: "If the audience is there for your face or voice, it may leave when you do.",
    ready: "How the format runs: who writes, edits and voices it, and how it hands over.",
  },
  {
    q: "Any strikes or policy problems?",
    why: "A surprise in due diligence is the fastest way to lose a deal.",
    ready: "Everything, upfront. Buyers forgive problems. They don't forgive surprises.",
  },
];

/** "The questions every buyer asks", with what to have ready for each. */
export function BuyerQuestions() {
  return (
    <div className="vx-reveal">
      <ol className="grid gap-px overflow-hidden rounded-xl border border-vx-line bg-vx-line sm:grid-cols-2 lg:grid-cols-3">
        {QUESTIONS.map((x, i) => (
          <li key={x.q} className="flex flex-col bg-vx-surface p-6">
            <span className="font-mono text-[12px] text-vx-faint">{String(i + 1).padStart(2, "0")}</span>
            <h3 className="mt-5 text-[17px] leading-snug tracking-[-0.01em] text-vx-ink">&ldquo;{x.q}&rdquo;</h3>
            <p className="mt-2 text-[14px] leading-relaxed text-vx-body">{x.why}</p>
            <p className="mt-4 border-t border-vx-line pt-4 text-[14px] leading-relaxed text-vx-body">
              <span className="font-medium text-vx-ink">Have ready: </span>
              {x.ready}
            </p>
          </li>
        ))}
      </ol>
      <div className="mt-5 flex flex-wrap justify-end gap-x-6 gap-y-2">
        <Link href="/guides/how-to-sell-a-youtube-channel" className="inline-flex items-center gap-1 text-[13px] text-vx-muted transition-colors duration-150 hover:text-vx-ink">
          How to sell your channel <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
        <Link href="/guides/what-lowers-youtube-channel-value" className="inline-flex items-center gap-1 text-[13px] text-vx-muted transition-colors duration-150 hover:text-vx-ink">
          Five things that lower a channel&apos;s value <ArrowUpRight className="size-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
