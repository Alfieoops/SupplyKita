import { describe, expect, it } from "vitest";
import { signInAs, signUpFresh } from "@/test/dbClients";

const U = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

describe("order tables and supplier directory", () => {
  it("contractor cannot insert an order directly", async () => {
    const c = await signInAs("contractor@supplykita.com");
    const { error } = await c.from("orders").insert({
      contractor_id: U(2), supplier_id: U(1), project_id: 1, payment_method: "Online Banking", po_number: "X",
      delivery_address: "x", contractor_company: "x", supplier_company: "x", project_name: "x",
    } as never);
    expect(error).not.toBeNull();
  });

  it("directory shows verified suppliers' phone but no document path", async () => {
    const c = await signInAs("contractor@supplykita.com");
    const { data, error } = await c.from("supplier_directory").select("*");
    expect(error).toBeNull();
    const borneo = data!.find(d => d.supplier_id === U(1))!;
    expect(borneo.phone_number).toBeTruthy();
    expect(borneo).not.toHaveProperty("ssm_doc_path");
    expect(data!.some(d => d.supplier_id === U(4))).toBe(false);
  });

  it("contractor can no longer read supplier rows directly", async () => {
    const c = await signInAs("contractor@supplykita.com");
    const { data } = await c.from("suppliers").select("supplier_id").eq("supplier_id", U(1));
    expect(data).toEqual([]);
  });

  it("admin cannot approve a supplier that never submitted", async () => {
    const fresh = await signUpFresh("supplier");
    const admin = await signInAs("admin@supplykita.com");
    const { error } = await admin.rpc("review_ssm", { p_supplier_id: fresh.userId, p_approve: true });
    expect(error).not.toBeNull();
  });
});
