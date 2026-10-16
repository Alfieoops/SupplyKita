import { describe, expect, it } from "vitest";
import { adminPasswordSql } from "./admin-password-sql";

describe("adminPasswordSql", () => {
  it("hashes the password for the demo admin only", () => {
    expect(adminPasswordSql("s3cret")).toBe(
      "update auth.users set encrypted_password = extensions.crypt('s3cret', extensions.gen_salt('bf')) where email = 'admin@supplykita.com';");
  });
  it("escapes quotes so a password can't break the statement", () => {
    expect(adminPasswordSql("it's")).toContain("crypt('it''s',");
  });
});
