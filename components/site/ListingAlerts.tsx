"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner, fieldClass } from "./form";
import { IconCheck } from "@/components/Icon";
import { subscribeToAlerts } from "@/lib/actions/listingAlerts";
import { firstTouch } from "@/lib/analytics/client";
import { ALERT_NICHES } from "@/lib/emailSequences";
import { cn } from "@/lib/utils";

/** "Email me new listings": email plus optional niches, double opt-in. */
export function ListingAlerts({ className }: { className?: string }) {
  const [email, setEmail] = useState("");
  const [niches, setNiches] = useState<string[]>([]);
  const [website, setWebsite] = useState("");
  const [startedAt] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const toggle = (key: string) => setNiches((n) => (n.includes(key) ? n.filter((k) => k !== key) : [...n, key]));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) return setError("Enter a valid email address.");
    setError("");
    setBusy(true);
    const res = await subscribeToAlerts({ email, niches, website, startedAt, firstTouch: firstTouch() });
    setBusy(false);
    if ("error" in res && res.error) return setError(res.error);
    setDone("message" in res ? res.message : "Check your inbox to confirm.");
  }

  return (
    <section id="alerts" aria-labelledby="alerts-title" className={cn("scroll-mt-24 rounded-xl border border-vx-line bg-vx-surface p-6 sm:p-7", className)}>
      {done ? (
        <div className="flex items-start gap-3" role="status">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-vx-green-bg text-vx-green">
            <IconCheck size={16} />
          </span>
          <div>
            <div className="text-[17px] tracking-[-0.02em] text-vx-ink">Almost done</div>
            <p className="mt-1 text-[14px] leading-relaxed text-vx-body">{done}</p>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} noValidate>
          <h2 id="alerts-title" className="text-[17px] tracking-[-0.02em] text-vx-ink">Get new listings by email</h2>
          <p className="mt-1.5 max-w-lg text-[14px] leading-relaxed text-vx-body">
            One email each time a channel passes our review. Pick the niches you want, or leave them all open. Unsubscribe any time.
          </p>

          {/* Honeypot: hidden from people, irresistible to bots. */}
          <input
            type="text"
            name="website"
            tabIndex={-1}
            autoComplete="off"
            aria-hidden
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
            className="absolute -left-[9999px] h-0 w-0 opacity-0"
          />

          <fieldset className="mt-5">
            <legend className="mb-2 text-[13px] font-medium text-vx-body">Niches {niches.length === 0 && <span className="font-normal text-vx-muted">(all)</span>}</legend>
            <div className="flex flex-wrap gap-1.5">
              {ALERT_NICHES.map((n) => {
                const on = niches.includes(n.key);
                return (
                  <button
                    key={n.key}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(n.key)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] ring-1 transition-[color,background-color,box-shadow,scale] duration-150 active:scale-[0.97]",
                      on ? "bg-vx-accent-soft text-vx-ink ring-vx-accent/40" : "bg-vx-surface text-vx-muted ring-vx-line hover:text-vx-ink",
                    )}
                  >
                    {on && <IconCheck size={12} className="text-vx-accent" />}
                    {n.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:max-w-md">
            <Input
              type="email"
              aria-label="Email address"
              autoComplete="email"
              placeholder="you@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={cn(fieldClass, "flex-1")}
            />
            <Button type="submit" variant="brand" className="h-10 px-4 text-[14px]" disabled={busy}>
              {busy && <Spinner />}
              Email me new listings
            </Button>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-[13px] text-vx-red">
              {error}
            </p>
          )}
        </form>
      )}
    </section>
  );
}
