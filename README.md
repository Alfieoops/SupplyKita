# SupplyKita

A web-based material supply management system that connects construction suppliers and contractors in Sabah.
Final Year Project, Faculty of Computing and Informatics, Universiti Malaysia Sabah (BI23110268).

**Live site:** https://supplykita.vercel.app

## Demo accounts

Demo supplier, contractor and administrator accounts exist for the evaluation. Their logins are kept privately by the author.

## Running it locally

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill in the Supabase URL and publishable (anon) key. Optionally set `ADMIN_PASSWORD`.
3. `npm run dev` and open http://localhost:5173

Other commands: `npm test` (unit), `npm run test:db` (database), `npm run e2e` (browser), `npm run typecheck`,
`npm run db:seed` (reset demo data), `npm run db:clean-tests` (remove test data), `npm run deploy` (publish to Vercel).

## Before a demo

The free Supabase project pauses after about a week without use. Open the live site the day before a demo or viva,
and again that morning, to wake it up. See `../SupplyKita-Docs/before-go-live.md` (kept outside this code folder) for settings that are deliberately relaxed for the evaluation.
