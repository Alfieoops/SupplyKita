# SupplyKita

A web-based material supply management system that connects construction suppliers and contractors in Sabah.
Final Year Project, Faculty of Computing and Informatics, Universiti Malaysia Sabah (BI23110268).

**Live site:** _set after the first deployment_

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Supplier | supplier@supplykita.com | demo123 |
| Contractor | contractor@supplykita.com | demo123 |

The administrator account is not public.

## Running it locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL and publishable (anon) key. Optionally set `ADMIN_PASSWORD`.
3. `npm run dev` and open http://localhost:5173

Other commands: `npm test` (unit), `npm run test:db` (database), `npm run e2e` (browser), `npm run typecheck`,
`npm run db:seed` (reset demo data), `npm run db:clean-tests` (remove test data), `npm run deploy` (publish to Vercel).

## Before a demo

The free Supabase project pauses after about a week without use. Open the live site the day before a demo or viva,
and again that morning, to wake it up. See `docs/before-go-live.md` for settings that are deliberately relaxed for the evaluation.
