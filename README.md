# ViralExchange

The website for [ViralExchange](https://viralexchange.io), a brokerage for buying and selling
monetized YouTube channels. Every deal closes through escrow.

- **Product scope and decisions:** [docs/SCOPE.md](docs/SCOPE.md)
- **Architecture, data model and deploy notes:** [CLAUDE.md](CLAUDE.md)

## Run it locally

```bash
npm install
npm run dev
```

You need a `.env.local` with at least `NEXT_PUBLIC_SUPABASE_URL`,
`NEXT_PUBLIC_SUPABASE_ANON_KEY` and `YOUTUBE_API_KEY`. The full list of variables is in
CLAUDE.md. Never commit their values.

## Database

Schema changes live in `supabase/migrations/`, numbered in order. Apply each one in the
Supabase SQL editor before deploying code that depends on it.

## Deploy

Pushing to `main` deploys to Netlify. Check the live site afterwards: Netlify doesn't
report build failures back to GitHub.
