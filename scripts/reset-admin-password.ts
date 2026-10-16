// npm run admin:reset-password — forces the admin password back to ADMIN_PASSWORD in .env.local
// (the way back in if it was forgotten after changing it on the Profile page).
import { runAdminPassword } from "./run-admin-password";

runAdminPassword(false);
console.log("Admin password reset from .env.local");
