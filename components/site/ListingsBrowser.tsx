"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { InterestDialog } from "./InterestDialog";
import { fieldClass } from "./form";
import { FadeScroller } from "./FadeScroller";
import { Empty, tableShell } from "./DataTable";
import { IconLock, IconSearch } from "@/components/Icon";
import { fmt, nicheLabel, nicheShort, usd } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Public listing row, read from the listings_public view (no channel name, link or seller details). */
export type PublicListing = {
  id: string;
  niche: string | null;
  subscribers: number | null;
  monthly_views: number | null;
  asking_price_usd: number | null;
  /** Average of the last 3 months, checked by our team in YouTube Studio. Null until checked. */
  verified_monthly_revenue_usd: number | null;
  revenue_verified_at: string | null;
};

export const PUBLIC_LISTING_FIELDS = "id,niche,subscribers,monthly_views,asking_price_usd,verified_monthly_revenue_usd,revenue_verified_at";

/** Niche filter, search and cards of approved listings. */
export function ListingsBrowser({ listings, failed }: { listings: PublicListing[] | null; failed: boolean }) {
  const [niche, setNiche] = useState("all");
  const [query, setQuery] = useState("");

  // Filter chips come from the niches actually listed, most common first.
  const chips = useMemo(() => {
    const tally = new Map<string, { label: string; count: number }>();
    for (const r of listings || []) {
      const label = nicheShort(r.niche);
      const key = label.toLowerCase();
      tally.set(key, { label, count: (tally.get(key)?.count ?? 0) + 1 });
    }
    const list = [...tally.entries()].map(([key, v]) => ({ key, ...v })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    return [{ key: "all", label: "All niches", count: listings?.length ?? 0 }, ...list];
  }, [listings]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (listings || []).filter((r) => {
      const n = (r.niche || "").toLowerCase();
      return (niche === "all" || nicheShort(r.niche).toLowerCase() === niche) && (!q || n.includes(q));
    });
  }, [listings, niche, query]);

  return (
    <>
    <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center">
      <FadeScroller className="min-w-0 flex-1">
        <div className="flex w-max gap-0.5 rounded-lg border border-vx-line bg-vx-subtle p-1" role="group" aria-label="Filter by niche">
          {chips.map((n) => (
            <button
              key={n.key}
              type="button"
              aria-pressed={niche === n.key}
              onClick={() => setNiche(n.key)}
              className={cn(
                "flex h-8 shrink-0 items-center gap-2 rounded-md px-3 text-[13px] whitespace-nowrap transition-[color,background-color,box-shadow,scale] duration-150 active:scale-[0.97]",
                niche === n.key
                  ? "bg-vx-surface text-vx-ink shadow-[0_1px_2px_rgba(var(--vx-shadow-rgb),0.08)] ring-1 ring-vx-line"
                  : "text-vx-muted hover:text-vx-ink",
              )}
            >
              {n.label}
              <span className={cn("font-mono text-[11px] tabular-nums", niche === n.key ? "text-vx-muted" : "text-vx-faint")}>
                {listings ? n.count : ""}
              </span>
            </button>
          ))}
        </div>
      </FadeScroller>
      <div className="relative w-full shrink-0 lg:w-60">
        <IconSearch size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-vx-faint" />
        <Input
          aria-label="Search listings by niche"
          placeholder="Search by niche"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className={cn(fieldClass, "h-[42px] pl-9")}
        />
      </div>
    </div>

    {listings === null ? (
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
        {[0, 1, 2].map((i) => (
          <li key={i} className="h-[268px] animate-pulse rounded-2xl bg-vx-surface ring-1 ring-vx-line" />
        ))}
      </ul>
    ) : failed || visible.length === 0 ? (
      <div className={cn("vx-reveal mt-5", tableShell)}>
        <Empty>
          {failed
            ? "We couldn't load listings. Refresh the page to try again."
            : listings.length === 0
              ? "No channels are listed right now. New ones appear here as soon as they're verified."
              : "No listings match that filter."}
        </Empty>
      </div>
    ) : (
      <ListingCards rows={visible} />
    )}
    {listings?.some((r) => r.verified_monthly_revenue_usd) && (
      <p className="mt-3 text-[12px] leading-relaxed text-vx-muted">
        Revenue is the monthly average over the last 3 months, checked by our team in the channel&apos;s YouTube Studio. &ldquo;On request&rdquo; means it hasn&apos;t been published yet.
      </p>
    )}
    </>
  );
}

/** Card layout: one card per listing, price first, then the three numbers buyers compare. */
function ListingCards({ rows }: { rows: PublicListing[] }) {
  return (
    <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {rows.map((r) => (
        <li
          key={r.id}
          className="group flex flex-col rounded-2xl bg-vx-surface p-5 ring-1 ring-vx-line transition-[box-shadow,translate] duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_-12px_rgba(var(--vx-shadow-rgb),0.25)] motion-reduce:hover:translate-y-0"
        >
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-vx-accent-soft text-vx-accent">
                <IconLock size={16} />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[15px] font-medium text-vx-ink">Verified {nicheShort(r.niche)} channel</div>
                <div className="truncate text-[13px] text-vx-muted">{nicheLabel(r.niche)}</div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex items-end justify-between gap-3">
            <div>
              <div className="font-mono text-[11px] text-vx-muted">Asking price</div>
              <div className="mt-1 text-[30px] leading-none font-normal tracking-[-0.03em] text-vx-ink tabular-nums">{usd(r.asking_price_usd)}</div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-vx-green-bg px-2.5 py-1 text-[12px] font-medium text-vx-green">
              <span className="size-1.5 rounded-full bg-vx-green" />
              Available
            </span>
          </div>

          <dl className="mt-5 grid grid-cols-3 divide-x divide-vx-line rounded-xl bg-vx-canvas py-3 ring-1 ring-vx-line">
            {[
              ["Subscribers", fmt(r.subscribers)],
              ["Views / mo", fmt(r.monthly_views)],
              ["Revenue", r.verified_monthly_revenue_usd ? usd(r.verified_monthly_revenue_usd) : "On request"],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 px-3">
                <dt className="truncate font-mono text-[10.5px] text-vx-muted">{label}</dt>
                <dd className={cn("mt-1 truncate text-[14px] tabular-nums", value === "On request" ? "text-vx-muted" : "font-medium text-vx-ink")}>{value}</dd>
              </div>
            ))}
          </dl>
          {r.verified_monthly_revenue_usd ? (
            <div className="mt-2 text-[11px] text-vx-green">Revenue verified{r.revenue_verified_at ? ` ${monthYear(r.revenue_verified_at)}` : ""}</div>
          ) : null}

          <div className="mt-auto pt-5">
            <InterestDialog listing={r} triggerClassName="h-10 w-full justify-center border-transparent text-[13px] ring-1 ring-vx-line" />
          </div>
        </li>
      ))}
    </ul>
  );
}

const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric" });
