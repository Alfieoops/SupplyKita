import { describe, expect, it } from "vitest";
import { toConversation, toQuote } from "./messaging-mappers";

const quoteRow = (over: object = {}) => ({
  quote_id: 7, conversation_id: 3, supplier_id: "s", contractor_id: "c", project_id: 101, delivery_address: "Site",
  payment_method: "Credit Terms (30 days)", status: "offered", needed_by: "2026-11-01", valid_until: "2026-10-20", order_id: null,
  created_at: "2026-10-18T00:00:00Z",
  quote_revisions: [
    { round: 1, proposed_by: "s", delivery_fee: 30, lead_time_days: 3, note: null, created_at: "2026-10-18T02:00:00Z",
      items: [{ material_id: 1, name: "Cement", uom: "bag", quantity: 50, unit_price: 19 }] },
    { round: 0, proposed_by: "c", delivery_fee: null, lead_time_days: null, note: "Urgent", created_at: "2026-10-18T00:00:00Z",
      items: [{ material_id: 1, name: "Cement", uom: "bag", quantity: 50, target_price: 18 }] },
  ],
  ...over,
});

describe("toQuote", () => {
  it("orders revisions and totals the latest priced one with delivery", () => {
    const q = toQuote(quoteRow() as never, new Date("2026-10-19T00:00:00Z"));
    expect(q.revisions.map(r => r.round)).toEqual([0, 1]);
    expect(q.revisions[0].items[0]).toMatchObject({ materialId: "1", quantity: 50, targetPrice: 18 });
    expect(q.total).toBe(50 * 19 + 30);
    expect(q.status).toBe("offered");
  });

  it("shows an offer past its valid-until date (in Malaysia) as expired", () => {
    expect(toQuote(quoteRow() as never, new Date("2026-10-20T17:00:00Z")).status).toBe("expired"); // 21 Oct in Malaysia
    expect(toQuote(quoteRow() as never, new Date("2026-10-20T15:00:00Z")).status).toBe("offered"); // still 20 Oct
  });

  it("never expires a settled quote", () => {
    expect(toQuote(quoteRow({ status: "accepted" }) as never, new Date("2027-01-01T00:00:00Z")).status).toBe("accepted");
  });
});

describe("toConversation", () => {
  const row = { conversation_id: 3, supplier_id: "s", contractor_id: "c", supplier_company: "Borneo", contractor_company: "Maju Bina",
    last_message_at: "2026-10-18T00:00:00Z", last_body: "Hi", unread: 2 };
  it("names the other side for each viewer", () => {
    expect(toConversation(row as never, "c").otherParty).toBe("Borneo");
    expect(toConversation(row as never, "s").otherParty).toBe("Maju Bina");
  });
});
