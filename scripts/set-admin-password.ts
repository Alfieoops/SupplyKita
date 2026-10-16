// After npm run db:seed: gives a brand-new admin account the password from ADMIN_PASSWORD (.env.local).
// Once the password has been set (from .env.local or on the Profile page) the demo reset leaves it alone;
// npm run admin:reset-password forces it back to .env.local.
import { runAdminPassword } from "./run-admin-password";

console.log(runAdminPassword(true) > 0 ? "Admin password set from .env.local" : "Admin password left as it is (already set)");
