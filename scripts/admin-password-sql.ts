// The statement that sets an account's password (bcrypt via pgcrypto); the demo admin by default.
// onlyIfDemo: change it only while it is still the starting demo123, so a password the admin set
// in the app survives a demo reset.
export function adminPasswordSql(password: string, opts: { email?: string; onlyIfDemo?: boolean } = {}): string {
  const lit = (v: string) => `'${v.replace(/'/g, "''")}'`;
  const demoOnly = opts.onlyIfDemo ? " and encrypted_password = extensions.crypt('demo123', encrypted_password)" : "";
  return `update auth.users set encrypted_password = extensions.crypt(${lit(password)}, extensions.gen_salt('bf')) where email = ${lit(opts.email ?? "admin@supplykita.com")}${demoOnly};`;
}
