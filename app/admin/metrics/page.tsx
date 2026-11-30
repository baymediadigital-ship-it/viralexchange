import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { PageTransition } from "@/components/site/PageTransition";
import { groupByLabel, heardFromLabel, pct, type Metrics } from "@/lib/analytics/report";
import { usd } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Metrics" };

const RANGES = [7, 30, 90] as const;

const card = "rounded-xl border border-vx-line bg-vx-surface";

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className={cn(card, "p-5")}>
      <div className="text-[13px] text-vx-muted">{label}</div>
      <div className="mt-2 text-[28px] leading-none tracking-[-0.03em] text-vx-ink tabular-nums">{value}</div>
      {note && <div className="mt-2 text-[12px] text-vx-muted">{note}</div>}
    </div>
  );
}

function List({ title, rows, empty }: { title: string; rows: { name: string; count: number | string }[]; empty: string }) {
  return (
    <section className={cn(card, "p-5")}>
      <h2 className="text-[15px] tracking-[-0.01em] text-vx-ink">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-3 text-[13px] text-vx-muted">{empty}</p>
      ) : (
        <ul className="mt-3 divide-y divide-vx-line">
          {rows.map((r) => (
            <li key={r.name} className="flex items-center justify-between gap-4 py-2 text-[14px]">
              <span className="truncate text-vx-body">{r.name}</span>
              <span className="text-vx-ink tabular-nums">{r.count}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function change(cur: number, prev: number) {
  if (!prev) return cur ? "First period with data" : undefined;
  const d = Math.round((100 * (cur - prev)) / prev);
  return `${d > 0 ? "+" : ""}${d}% vs the period before`;
}

export default async function MetricsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?next=/admin/metrics");

  const requested = Number((await searchParams).days);
  const days = RANGES.find((r) => r === requested) ?? 7;
  const { data, error } = await supabase.rpc("admin_metrics", { p_days: days });
  if (error) {
    if (/not allowed/.test(error.message)) redirect("/");
    console.error("admin_metrics failed:", error);
  }
  const m = data as Metrics | null;

  return (
    <PageTransition>
      <main className="px-5 pb-24 sm:px-6">
        <div className="mx-auto max-w-6xl pt-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Link href="/admin" className="text-[13px] text-vx-muted hover:text-vx-ink">
                ← Listings
              </Link>
              <h1 className="mt-3 text-[32px] leading-none font-normal tracking-[-0.035em] text-vx-ink">Metrics</h1>
            </div>
            <nav aria-label="Date range" className="flex gap-1 rounded-full border border-vx-line bg-vx-surface p-1">
              {RANGES.map((r) => (
                <Link
                  key={r}
                  href={`/admin/metrics?days=${r}`}
                  aria-current={r === days ? "page" : undefined}
                  className={cn(
                    "rounded-full px-3.5 py-1.5 text-[13px] transition-colors",
                    r === days ? "bg-vx-ink text-vx-canvas" : "text-vx-muted hover:text-vx-ink",
                  )}
                >
                  {r} days
                </Link>
              ))}
            </nav>
          </div>

          {!m ? (
            <p className="mt-10 text-[14px] text-vx-red">Couldn&apos;t load the metrics. Has migration 0009 been run in Supabase?</p>
          ) : (
            <Report m={m} />
          )}
        </div>
      </main>
    </PageTransition>
  );
}

function Report({ m }: { m: Metrics }) {
  const { traffic: t, funnel: f, marketplace: mk, lead_sources: ls } = m;
  const funnel: [string, number, string?][] = [
    ["Visitors", t.visitors],
    ["Valuations run", f.valuations_run, pct(f.valuations_run, t.visitors) + " of visitors"],
    ["Valuation emails captured", f.valuation_leads, pct(f.valuation_leads, f.valuations_run) + " of valuations"],
    ["Listings submitted", f.listings_submitted],
    ["Listings approved", f.listings_approved],
    ["Buyer inquiries", f.inquiries],
    ["Buyer applications", f.buyer_applications],
    ["New accounts", f.signups],
    ["Deals closed", f.deals_closed, f.deals_closed ? usd(f.volume_closed) : undefined],
  ];

  return (
    <div className="mt-8 flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Visitors" value={String(t.visitors)} note={change(t.visitors, t.visitors_prev)} />
        <Stat label="Valuation leads" value={String(f.valuation_leads)} note={`${f.valuations_run} valuations run`} />
        <Stat label="Listings submitted" value={String(f.listings_submitted)} note={`${mk.pending_review} waiting for your review`} />
        <Stat label="Buyer interest" value={String(f.inquiries + f.buyer_applications)} note={`${f.inquiries} inquiries · ${f.buyer_applications} applications`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <section className={cn(card, "p-5")}>
          <h2 className="text-[15px] tracking-[-0.01em] text-vx-ink">Funnel</h2>
          <ul className="mt-3 divide-y divide-vx-line">
            {funnel.map(([label, n, note]) => (
              <li key={label} className="flex items-center justify-between gap-4 py-2 text-[14px]">
                <span className="text-vx-body">{label}</span>
                <span className="flex items-baseline gap-3">
                  {note && <span className="text-[12px] text-vx-muted">{note}</span>}
                  <span className="w-10 text-right text-vx-ink tabular-nums">{n}</span>
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section className={cn(card, "p-5")}>
          <h2 className="text-[15px] tracking-[-0.01em] text-vx-ink">Marketplace</h2>
          <ul className="mt-3 divide-y divide-vx-line text-[14px]">
            <li className="flex justify-between py-2">
              <span className="text-vx-body">Live listings</span>
              <span className="text-vx-ink tabular-nums">{mk.live_listings}</span>
            </li>
            <li className="flex justify-between py-2">
              <span className="text-vx-body">Waiting for review</span>
              <span className="text-vx-ink tabular-nums">{mk.pending_review}</span>
            </li>
            {Object.entries(mk.pipeline).map(([stage, n]) => (
              <li key={stage} className="flex justify-between py-2">
                <span className="text-vx-body capitalize">Deals in {stage.replace("_", " ")}</span>
                <span className="text-vx-ink tabular-nums">{n}</span>
              </li>
            ))}
            <li className="flex justify-between gap-4 py-2">
              <span className="text-vx-body">Listings with an inquiry within 14 days</span>
              <span className="shrink-0 text-vx-ink tabular-nums">
                {mk.listings_checked ? `${mk.listings_with_inquiry_14d} of ${mk.listings_checked}` : "–"}
              </span>
            </li>
            <li className="flex justify-between py-2">
              <span className="text-vx-body">Median days to first inquiry</span>
              <span className="text-vx-ink tabular-nums">{mk.median_days_to_first_inquiry ?? "–"}</span>
            </li>
          </ul>
          <p className="mt-3 text-[12px] leading-relaxed text-vx-muted">
            Inquiry speed looks at listings approved 14 to 90 days ago, so each has had two full weeks.
          </p>
        </section>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <List
          title="Where visitors came from"
          rows={groupByLabel(t.sources, (s) => s.source, (s) => s.visits)}
          empty="No visits recorded yet."
        />
        <List
          title="Where leads came from"
          rows={[
            ...groupByLabel(ls.landed_from, (s) => s.source, (s) => s.leads),
            ...(ls.untracked ? [{ name: "Not tracked (before tracking began)", count: ls.untracked }] : []),
          ]}
          empty="No leads in this period."
        />
        <List
          title="What leads told us"
          rows={groupByLabel(ls.told_us, (s) => s.source, (s) => s.leads, heardFromLabel)}
          empty="Nobody has answered “How did you hear about us?” yet."
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <List title="Top landing pages" rows={t.landing_pages.map((p) => ({ name: p.path, count: p.visits }))} empty="No visits recorded yet." />
        <Stat label="Page views" value={String(t.pageviews)} note={t.mobile_share !== null ? `${t.mobile_share}% of visits on mobile` : undefined} />
        <Stat label="Deals closed" value={String(f.deals_closed)} note={f.deals_closed ? `${usd(f.volume_closed)} in sales` : undefined} />
      </div>

      <p className="text-[12px] leading-relaxed text-vx-muted">
        Visits are counted without cookies: each visitor is an anonymous hash that resets daily, so one person visiting on three days counts three
        times. Your own browser is excluded once you&apos;ve opened the admin pages.
      </p>
    </div>
  );
}
