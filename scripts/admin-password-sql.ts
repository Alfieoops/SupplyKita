// The statement that sets the demo admin's password (bcrypt via pgcrypto).
export function adminPasswordSql(password: string): string {
  return `update auth.users set encrypted_password = extensions.crypt('${password.replace(/'/g, "''")}', extensions.gen_salt('bf')) where email = 'admin@supplykita.com';`;
}
