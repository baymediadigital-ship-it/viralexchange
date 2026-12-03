# Product scope

What viralexchange.io does, what it deliberately doesn't, and what it takes to change that.
Building is cheap now, so scope creep is the main risk: write it down before building it.

## The job

Help sellers of monetized YouTube channels get a fair price safely, and help serious buyers
find verified channels, with every deal closed through escrow. The site does four things:

1. **Bring sellers in:** free valuation tool, guides, sell form.
2. **Vet supply:** seller accounts, admin review and approval, private channel identities.
3. **Show buyers what's available:** public listings and the deal pipeline, "express
   interest", buyer applications on `/acquire`.
4. **Run the back office:** admin approvals, seller price edits, email notifications,
   metrics.

## Deliberately out of scope (for now)

- Taking or holding payments. Escrow is a third-party service, outside the site.
- Public channel names, links or contact details before a buyer is verified and in a deal.
- Direct buyer-to-seller messaging on the site. We broker every conversation.
- Auctions, bidding or self-serve checkout.
- Upfront or paid listing fees.
- Platforms other than YouTube (TikTok, Instagram, newsletters).
- The Telegram Buyers Lounge (paused until the owner reopens it).
- Building our own ops tooling for X or DMs; that runs on Grok bots, outside this repo.

## Adding a feature

Add something only when at least one of these is true, and say which in the decision log:

- **User evidence:** three or more real sellers or buyers asked for it or got stuck without it.
- **A funnel number it should move:** name the metric on `/admin/metrics` and the expected direction.
- **Trust, legal or security:** it closes a risk.
- **Founder time:** it removes recurring manual work.

Polish without one of these waits.

## Numbers we watch

All on `/admin/metrics` and in the Monday email. Tracking started 2026-11-30.

- Visitors → valuations run → valuation emails → listings submitted → approved.
- Buyer inquiries and applications per live listing.
- Share of listings with an inquiry within 14 days of approval, and median days to the first inquiry.
- Where leads come from (landing source and "How did you hear about us?").

Targets: set after four weeks of baseline data (late December 2026), not before.

## Decision log

Newest first. One line each: date, decision, why.

- 2026-12-03: `/listings` shows cards instead of a table, on desktop and mobile (owner's choice after comparing a prototype). Why: reads more like a marketplace and the asking price stands out on phones. Metric: inquiries per live listing.
- 2026-12-03: Sale and asking prices of individual deals are private by default (`deals.price_public`, admin opt-in per deal); the public sees closed-deal count and total volume rounded down to $10k (`deals_public_totals`). Why: owner's call to keep deal prices private. The "Closed prices published" claim on the homepage was removed.
- 2026-12-03: Valuation report email plus two follow-ups (day 3, day 8; stop if they list or unsubscribe), and double opt-in new-listing email alerts on `/listings`, sent hourly by `netlify/functions/email-jobs.mts`. Why: the valuation page promised a copy we never sent, and with the Buyers Lounge paused buyers had no way to hear about new listings. Metrics: listings submitted per valuation lead should rise; inquiries per live listing should rise.
- 2026-12-01: Verified monthly revenue on listings (admin-set after checking YouTube Studio, average of the last 3 months; seller-reported revenue stays private). Why: buyers price on income, and "just listed" posts on X need a revenue line. Metric: inquiries per live listing should rise.
- 2026-12-01: Homepage sections "What moves your price" (checklist) and "The six questions every buyer asks", adapted from a competitor's seller page. Metric: valuations run per visitor should rise.
- 2026-11-30: Cookieless first-party analytics, lead sources and a weekly metrics email. Why: we couldn't tell which channels bring sellers.
- 2026-11-27: Home, `/listings` and `/deals` render on the server; added `/guides`. Why: search traffic.
- 2026-11-27: Public reads go only through `listings_public` and `deals_public_pipeline`. Why: channel names were readable through the API.
- 2026-11-27: Buyers Lounge paused (`BUYERS_LOUNGE_OPEN = false`); "Express interest" form instead.
- 2026-11-26: Sellers must sign up to list; every listing is reviewed; after approval sellers can change only the asking price.
- 2026-11-26: Transactional email moved from Google Apps Script to Resend.
- 2026-11-25: Redesign live; original logo kept everywhere. Why: followers already recognise it.
