# Before going live

Development settings that make testing easy but would be unsafe on a public site.
Work through every item before the app is shared outside the project team.

## Must do

1. **Remove the demo logins.**
   - The login page shows quick-login buttons, and all seeded accounts use the password `demo123`, **including the admin account**.
   - Anyone who sees the page could log in as admin.
   - Either delete the seeded accounts or give them strong passwords, and remove the "Demo Quick Login" box from `LoginPage.tsx`.
   - **Done for the evaluation site (Sprint 5):** the admin password comes from `ADMIN_PASSWORD` in `.env.local` (set once by `npm run db:seed` on a new database; after that the demo reset leaves it alone, it can be changed on the admin Profile page, and `npm run admin:reset-password` forces it back to `.env.local`), and the whole Demo Quick Login box only appears in local development; the live login page is a plain sign-in form. The demo supplier and contractor keep `demo123` on purpose, and their logins are handed out privately. Before real businesses use it, give those accounts strong passwords too.
2. **Turn email confirmation back on.**
   - `supabase/config.toml`: `[auth.email] enable_confirmations = true`.
   - Also set up a real SMTP sender (`[auth.email.smtp]`). Supabase's built-in sender allows only about 2 emails an hour, which would block sign-ups.
   - **Kept off on purpose for the evaluation (Sprint 5, decision 1):** examiners can try registering without waiting for an email. Evaluation participants use the demo accounts and don't sign up.
3. **Restore the login rate limit.** `supabase/config.toml`: `[auth.rate_limit] sign_in_sign_ups = 30` (raised to 300 for test runs).
   - **Kept at 300 on purpose for the evaluation (Sprint 5, decision 1).**
4. **Point auth at the real address.** Set `site_url` and `additional_redirect_urls` in `supabase/config.toml` to the deployed URL instead of `http://localhost:5173`.
   - **Done (Sprint 5):** `site_url` is https://supplykita.vercel.app; localhost stays in `additional_redirect_urls` for development. Pushed and checked with `config diff`. Note that `config.toml`'s pooler sizes were matched to the live values (15 / 200) so a push doesn't change them.
5. **Push the settings:** `npx supabase config push`, then check `npx supabase config diff` shows no auth differences.
6. **Stop testing against the live project.**
   - The database and browser tests create accounts and orders.
   - Use a separate Supabase project for tests, or stop running `npm run test:db` / `npm run e2e` once real users are on it.
   - Run `npm run db:clean-tests` one last time.

## Should do

7. **Turn on two-factor sign-in for administrators.** Authenticator-app MFA was switched off by the first config push.
8. **Fix the deferred review findings that affect data integrity.**
   - A cancelled order's payment slip can still be verified.
   - Slip files aren't checked to exist.
   - There are no length limits on order text fields.
   - A suspended supplier can still change their photos.
9. **Wake the free Supabase project before any demo or viva.** Free projects pause after about a week with no activity.
10. **Tidy Storage.** Files uploaded by test accounts stay behind after `db:clean-tests`. Delete them from the dashboard: buckets `ssm-docs`, `material-images`, `payment-slips`.
