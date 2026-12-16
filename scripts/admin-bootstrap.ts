/**
 * Creates the first owner account. The password is read from the environment
 * (never a CLI argument, which would land in shell history).
 *   ADMIN_EMAIL=you@example.com ADMIN_NAME="De'Aris Henry" ADMIN_PASSWORD='…' npm run admin:bootstrap
 * The owner must enrol TOTP MFA at first login.
 */
import { createAdmin } from "../lib/server/admin-users";

const email = process.env.ADMIN_EMAIL, name = process.env.ADMIN_NAME, pw = process.env.ADMIN_PASSWORD;
if (!email || !name || !pw) {
  console.error("Set ADMIN_EMAIL, ADMIN_NAME and ADMIN_PASSWORD");
  process.exit(1);
}
createAdmin(email, name, pw, ["owner"])
  .then((id) => { console.log(`Owner created (${id}). Sign in at /admin/login and enrol MFA.`); process.exit(0); })
  .catch((e) => { console.error(e.message); process.exit(1); });
