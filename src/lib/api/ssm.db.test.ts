import { adminPassword } from "@/test/adminPassword";
import { afterAll, describe, expect, it } from "vitest";
import { supabase } from "@/lib/supabase";
import { reviewSsm, submitSsm } from "./ssm";

const U6 = "00000000-0000-0000-0000-000000000006";
const as = async (email: string) => {
  await supabase.auth.signOut();
  const { error } = await supabase.auth.signInWithPassword({ email, password: email === "admin@supplykita.com" ? adminPassword() : "demo123" });
  if (error) throw error;
};
const supplierRow = async () =>
  (await supabase.from("suppliers").select("verify_status, ssm_reject_reason, ssm_reviewed_by, ssm_doc_path").eq("supplier_id", U6).single()).data!;

afterAll(async () => {
  // Restore the seed state: u6 is Rejected and Suspended.
  await as("admin@supplykita.com");
  await supabase.from("suppliers").update({ verify_status: "Rejected", ssm_reject_reason: null }).eq("supplier_id", U6);
  await supabase.from("users").update({ status: "Suspended" }).eq("user_id", U6);
  await supabase.auth.signOut();
});

describe("SSM verification", () => {
  it("rejected supplier re-submits and returns to Pending with the reason cleared", async () => {
    await as("admin@supplykita.com");
    await supabase.from("users").update({ status: "Active" }).eq("user_id", U6);
    // u6 is Rejected in the seed; an admin records the reason directly.
    await supabase.from("suppliers").update({ ssm_reject_reason: "Document is blurry" }).eq("supplier_id", U6);
    expect(await supplierRow()).toMatchObject({ verify_status: "Rejected", ssm_reject_reason: "Document is blurry" });

    await as("supplier4@supplykita.com");
    const pdf = new File([new Uint8Array([37, 80, 68, 70])], "ssm cert.pdf", { type: "application/pdf" });
    await submitSsm("200103456789", pdf);
    const row = await supplierRow();
    expect(row).toMatchObject({ verify_status: "Pending", ssm_reject_reason: null, ssm_reviewed_by: null });
    expect(row.ssm_doc_path).toMatch(new RegExp(`^${U6}/`));
  });

  it("refuses a rejection without a reason", async () => {
    await as("admin@supplykita.com"); // u6 is Pending after the previous test
    await expect(reviewSsm(U6, false, "  ")).rejects.toThrow(/reason/i);
  });

  it("does not let a contractor review suppliers", async () => {
    await as("contractor@supplykita.com");
    await expect(reviewSsm(U6, true)).rejects.toThrow();
  });
});
