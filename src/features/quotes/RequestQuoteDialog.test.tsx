import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { Material, Project } from "@/types/domain";
import { RequestQuoteDialog } from "./RequestQuoteDialog";

afterEach(cleanup);
const cement = { id: "1", name: "Portland Cement 50kg", supplierId: "s1" } as Material;
const myDate = (offsetDays: number) => new Date(Date.now() + offsetDays * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });

describe("RequestQuoteDialog", () => {
  it("refuses a needed-by date in the past", async () => {
    const onSubmit = vi.fn(async () => {});
    render(<RequestQuoteDialog supplierId="s1" materials={[cement]} defaultAddress="Site" onClose={vi.fn()} onSubmit={onSubmit}
      projects={[{ id: "3", name: "General", contractorId: "c1", status: "Active", isDefault: true } as Project]} initialRows={[{ materialId: "1", quantity: 5 }]} />);
    const neededBy = screen.getByLabelText("Needed by");
    expect(neededBy.getAttribute("min")).toBe(myDate(0));
    fireEvent.change(neededBy, { target: { value: myDate(-1) } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByText("Needed by can't be in the past.")).toBeTruthy();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});
