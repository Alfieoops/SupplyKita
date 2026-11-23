# SupplyKita

Web-based material supply management system connecting construction suppliers and contractors in Sabah (FYP, UMS FCI, BI23110268). React + TypeScript + Vite + Tailwind front end; Supabase back end from Sprint 1. Design spec, sprint plans, report, presentation and evaluation kit live outside this code folder, in `../SupplyKita-Docs/` (not tracked by git).

- `npm run dev`: dev server on http://localhost:5173
- `npm test`: unit tests (Vitest)
- `npm run e2e`: browser tests (Playwright)
- `npm run typecheck`: TypeScript check
- `npm run test:db`: database tests against the linked Supabase project (creates `@test.supplykita.dev` accounts)
- `npm run db:push` / `npm run db:types`: apply migrations / regenerate `src/types/database.ts`
- `npm run db:seed`: (re)apply demo accounts and materials from `src/app/state/seed.ts`
- `npm run db:clean-tests`: delete all `@test.supplykita.dev` accounts and their data
- `../SupplyKita-Docs/before-go-live.md`: development-only settings (demo logins, email confirmation off, raised login limit) that must be reversed before real users

## Versions
- **V2 (this folder, `main`)**: Supabase project `supplykita-v2` (xrcrjchbnxzsbtdnpyun), site https://supplykita-v2.vercel.app. All new work goes here.
- **V1 (frozen backup)**: tag `v1.0` / branch `v1`, folder `~/Desktop/SupplyKita-V1`, Supabase `supplykita` (jchynacdvpsqbcnefbrw), site https://supplykita.vercel.app. Don't change it.
