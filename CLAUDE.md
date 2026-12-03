@AGENTS.md

# ViralExchange

A brokerage for buying and selling monetized YouTube channels (viralexchange.io), run by
Baymedia LLC. Sellers list a channel, we verify and approve it, verified buyers express
interest, and every deal closes through a third-party escrow service. The site is the
storefront and the back office; the deals themselves are brokered by people.

**This repository is public.** Never commit secrets, env values, customer data, commission
terms, DM scripts or internal ops playbooks. Product scope and architecture are fine.

Read `docs/SCOPE.md` before adding a feature, and add a line to its decision log when you
make a product decision.

## Stack

- Next.js 16 App Router (Turbopack), React 19, TypeScript. This Next version has breaking
  changes: check `node_modules/next/dist/docs/` before using an API (see AGENTS.md).
- Supabase (Postgres, Auth, RLS). Netlify hosting with `@netlify/plugin-nextjs`.
- Tailwind v4 with `--vx-*` design tokens in `app/globals.css`; shadcn/base-ui primitives in
  `components/ui`. Inter + Geist Mono.
- Resend for email (`lib/email.ts`), optional Telegram bot for approvals (`lib/telegram.ts`).

Commands: `npm run dev` (local preview config "viralexchange-dev", port 3100),
`npx tsc --noEmit -p .`, `npx eslint app lib components netlify`, `npm run build`.
There are no automated tests yet. If a build fails with next/font "Can't resolve
@vercel/turbopack-next/internal/font/google/font", run `rm -rf .next`.

## Code map

- `app/` routes. Public: `/` (HomeClient + SellForm), `/listings`, `/deals` (pipeline and
  closed sales), `/valuation`, `/acquire` (buyer applications), `/guides`, `/privacy`,
  `/terms`, `/email` (confirm alerts / unsubscribe, from email links). Members: `/account`,
  `/account/settings`. Admin: `/admin`, `/admin/metrics`.
  API: `/api/youtube/channel-stats`, `/api/telegram` (webhook), `/api/t` (analytics),
  `/api/unsubscribe` (one-click unsubscribe from the List-Unsubscribe header).
- `lib/actions/` server actions, one file per form or area.
- `lib/publicData.ts` server reads for public pages (cookie-free client,
  `lib/supabase/public.ts`, so pages can be cached with `revalidate = 60`).
- `lib/supabase/` clients: `server.ts` (user session), `client.ts` (browser), `public.ts`
  (anon, no cookies), `admin.ts` (service role: trusted server code only, never client).
- `lib/analytics/` cookieless analytics: `client.ts` (browser), `report.ts` (report shape,
  source labels, weekly email; must stay import-free), `leadSource.ts`.
- `lib/guides.ts` guide content; `lib/faq.ts`; `lib/seo.tsx` JSON-LD helpers.
- `components/site/` site components; `components/site/links.ts` has feature flags
  (`BUYERS_LOUNGE_OPEN = false`: the Telegram Buyers Lounge is paused, never link it).
- Email: `lib/email.ts` (transactional sends), `lib/emailLayout.ts` (the one layout, import-free),
  `lib/emailSequences.ts` (valuation follow-ups and listing-alert copy, niche groups; imports only
  `./emailLayout` and `./format`), `lib/emailPrefs.ts` (token lookup, confirm, unsubscribe; server only).
- `netlify/functions/weekly-metrics.mts` scheduled Monday email, and `email-jobs.mts` hourly
  (due valuation follow-ups, alerts for newly approved listings). Both import lib files by relative
  path only; no `@/` aliases there.
- `supabase/migrations/` numbered SQL, applied by hand in the Supabase SQL editor, in order.

## Data and security model

- Tables: `profiles` (role: buyer/seller/admin), `listings` (status: draft → available →
  pending_sale → sold, or withdrawn/rejected), `deals` (stage: inquiry → negotiating →
  due_diligence → closed, or lost), `listing_inquiries`, `valuation_leads`,
  `acquisition_applications`, `analytics_events`, `listing_alerts`, `email_optouts`.
- RLS is on everywhere. Admin access is `is_admin()`. `is_trusted_backend()` is true for the
  service role and direct dashboard sessions.
- The public never reads `listings` or `deals` directly. It reads three views:
  `listings_public` (approved listings, no channel name, link or contact details; shows the
  admin-verified revenue, never the seller-reported `monthly_revenue_usd`),
  `deals_public_pipeline` (channel name only once a deal is closed; asking and sale price only
  where an admin set `deals.price_public`, default false) and `deals_public_totals` (closed count,
  volume rounded down to $10k so one closing can't reveal its price).
  Channel identities stay private until a buyer is verified and in a deal. Keep it that way.
- Triggers enforce: users can't change their own role; sellers can't change listing
  status; after review a seller may change only the asking price; only admins can set
  `verified_monthly_revenue_usd` (stamps `revenue_verified_at`);
  `listings.approved_at` is stamped when a listing first goes live.
- Analytics stores no IP and sets no cookies: visitors are a daily-salted hash
  (`track_event()`, salts deleted daily). Keep it that way; the privacy policy says so.
- Marketing email (valuation follow-ups, listing alerts) is server-only: `listing_alerts` and
  `email_optouts` have no public policies; a trigger stops public inserts into `valuation_leads`
  from starting a sequence or picking a token. Alerts are double opt-in. Every marketing email has
  an unsubscribe link and List-Unsubscribe headers; one opt-out stops both. `listings.alerted_at`
  makes each listing announce once (rows live before 0011 were marked as announced).
- Seller sign-up is required to list. Admin listing decisions email the seller and
  revalidate `/`, `/listings` and `/deals`.

## Deploys

- Push to `main` deploys to Netlify. Netlify reports nothing back to GitHub: after a push,
  confirm the live site changed (fetch a changed page, or check the `x-nextjs-date` header).
- Netlify's secret scan fails the whole deploy if any secret env var's value appears in
  the build. Only keys in `SECRETS_SCAN_OMIT_KEYS` (netlify.toml) are exempt. Don't create
  duplicate env vars that hold the same secret. Changing scan settings needs the owner's OK.
- Apply a migration before pushing code that depends on it (forms write new columns).
- Env var names (values live only in Netlify and `.env.local`): NEXT_PUBLIC_SUPABASE_URL,
  NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, YOUTUBE_API_KEY,
  RESEND_API_KEY, EMAIL_FROM, ADMIN_EMAIL, TELEGRAM_BOT_TOKEN, TELEGRAM_ADMIN_CHAT_ID,
  TELEGRAM_WEBHOOK_SECRET, NEXT_PUBLIC_SITE_URL.

## House rules

- Brand: keep `public/logo.jpg` as the logo everywhere; don't recolor or restyle the brand
  without the owner asking.
- Copy: plain, direct, operator voice. Never invent numbers, statistics, testimonials or
  deals. Valuation multiples shown anywhere must match the valuation tool
  (`app/valuation/ValuationClient.tsx`); the Thread Library's "6 to 8x" is unresolved, so
  don't state a market range in new copy until the owner settles it.
- Never promise anything (privacy, timing, guarantees) the code or the owner doesn't do.
- No prices or estimates for a specific channel outside the valuation tool.
- Pushing to `main` and changing the live database need the owner's explicit go-ahead.

## Session routine

Start: read this file and `docs/SCOPE.md`. End: if you made a product decision or added a
feature, add one line to the decision log in `docs/SCOPE.md`, and update this file if the
architecture, data model or deploy steps changed.
