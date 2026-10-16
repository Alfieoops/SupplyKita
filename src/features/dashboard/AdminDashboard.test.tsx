import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import type { Order, User } from "@/types/domain";
import { DEFAULT_LAYOUT, type LayoutEntry } from "./widgets";

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));
import { AdminDashboard } from "./AdminDashboard";

afterEach(() => { cleanup(); vi.clearAllMocks(); });
const me = { id: "a", name: "Mohammad Alfian", role: "admin", email: "admin@supplykita.com", company: "SupplyKita", status: "Active" } as User;
const user = (id: string, role: User["role"], extra: Partial<User> = {}) =>
  ({ id, name: `Name ${id}`, role, email: `${id}@x.com`, company: "", status: "Active", ...extra }) as User;
const USERS = [me, user("s1", "supplier", { ssmStatus: "Pending", joinedAt: "2026-10-20T00:00:00Z" }), user("c1", "contractor", { joinedAt: "2026-10-19T00:00:00Z" })];
const MORNING = new Date("2026-10-21T01:00:00Z"); // 9am in Malaysia
const order = (date: string, total: number) => ({ id: date, date, total, status: "Delivered" }) as Order;

function show(props: Partial<React.ComponentProps<typeof AdminDashboard>> = {}) {
  const onSaveLayout = props.onSaveLayout ?? vi.fn(async () => {});
  render(<MemoryRouter><AdminDashboard me={me} users={USERS} orders={[]} report={null} layout={DEFAULT_LAYOUT} now={MORNING} {...props} onSaveLayout={onSaveLayout} /></MemoryRouter>);
  return onSaveLayout;
}
const order_ = () => screen.getAllByTestId(/^widget-/).map(e => e.dataset.testid!.replace("widget-", ""));
const panel = () => screen.getByRole("dialog", { name: "Customise dashboard" });

describe("AdminDashboard", () => {
  it("greets the admin and shows the ten widgets in the default order", () => {
    show();
    expect(screen.getByText("Good morning, Mohammad")).toBeTruthy();
    expect(order_()).toEqual(DEFAULT_LAYOUT.map(e => e.id));
  });

  it("hides and moves widgets, previews them, and saves the layout", async () => {
    const onSave = show();
    fireEvent.click(screen.getByRole("button", { name: "Customise" }));
    fireEvent.click(within(panel()).getByRole("switch", { name: "Show Suppliers" }));
    fireEvent.click(within(panel()).getByRole("button", { name: "Move Recent sign-ups up" }));
    fireEvent.click(within(panel()).getByRole("button", { name: "Move Recent sign-ups up" }));
    expect(order_()).not.toContain("suppliers");
    expect(order_().slice(-3)).toEqual(["recent-signups", "regional-gaps", "order-trend"]);
    fireEvent.click(within(panel()).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = (onSave as ReturnType<typeof vi.fn>).mock.calls[0][0] as LayoutEntry[];
    expect(saved.find(e => e.id === "suppliers")!.visible).toBe(false);
    expect(saved.map(e => e.id).slice(-3)).toEqual(["recent-signups", "regional-gaps", "order-trend"]);
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Customise dashboard" })).toBeNull());
    expect(toast.success).toHaveBeenCalledWith("Dashboard saved");
  });

  it("keeps the panel and its changes open when the saved layout arrives again", () => {
    const onSaveLayout = vi.fn(async () => {});
    const view = (layout: LayoutEntry[]) => <MemoryRouter><AdminDashboard me={me} users={USERS} orders={[]} report={null} layout={layout} now={MORNING} onSaveLayout={onSaveLayout} /></MemoryRouter>;
    const { rerender } = render(view(DEFAULT_LAYOUT));
    fireEvent.click(screen.getByRole("button", { name: "Customise" }));
    fireEvent.click(within(panel()).getByRole("switch", { name: "Show Suppliers" }));
    rerender(view(DEFAULT_LAYOUT.map(e => ({ ...e })))); // a late duplicate load: same layout, new array
    expect(panel()).toBeTruthy();
    expect(order_()).not.toContain("suppliers");
  });

  it("throws changes away on Cancel", () => {
    const onSave = show();
    fireEvent.click(screen.getByRole("button", { name: "Customise" }));
    fireEvent.click(within(panel()).getByRole("switch", { name: "Show Suppliers" }));
    fireEvent.click(within(panel()).getByRole("button", { name: "Cancel" }));
    expect(order_()).toContain("suppliers");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("puts the default back with Reset to default (still unsaved)", () => {
    const onSave = show({ layout: DEFAULT_LAYOUT.map(e => ({ ...e, visible: e.id !== "ssm-queue" })) });
    expect(order_()).not.toContain("ssm-queue");
    fireEvent.click(screen.getByRole("button", { name: "Customise" }));
    fireEvent.click(within(panel()).getByRole("button", { name: "Reset to default" }));
    expect(order_()).toContain("ssm-queue");
    expect(onSave).not.toHaveBeenCalled();
  });

  it("keeps the panel and the changes open when saving fails", async () => {
    show({ onSaveLayout: vi.fn(async () => { throw new Error("offline"); }) });
    fireEvent.click(screen.getByRole("button", { name: "Customise" }));
    fireEvent.click(within(panel()).getByRole("switch", { name: "Show Suppliers" }));
    fireEvent.click(within(panel()).getByRole("button", { name: "Save" }));
    expect(await within(panel()).findByText(/offline/)).toBeTruthy();
    expect(order_()).not.toContain("suppliers");
  });

  it("says the dashboard is empty when everything is hidden, and offers Customise", () => {
    show({ layout: DEFAULT_LAYOUT.map(e => ({ ...e, visible: false })) });
    expect(screen.getByText("Your dashboard is empty")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Customise" }).at(-1)!);
    expect(panel()).toBeTruthy();
  });

  it("shows a notice when the saved layout couldn't be loaded", () => {
    show({ layoutNotice: "Couldn't load your saved layout; showing the default." });
    expect(screen.getByText("Couldn't load your saved layout; showing the default.")).toBeTruthy();
  });

  it("fills the new widgets from the data", () => {
    const thisMonth = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kuching" });
    show({ orders: [order(thisMonth, 1500)], now: new Date() });
    const ssm = screen.getByTestId("widget-ssm-queue");
    expect(within(ssm).getByText("1")).toBeTruthy();
    expect(within(ssm).getByRole("link", { name: "Review" }).getAttribute("href")).toBe("/admin/verification");
    expect(within(screen.getByTestId("widget-sales-month")).getByText(/1,500/)).toBeTruthy();
    expect(within(screen.getByTestId("widget-sales-month")).getByText("New this month")).toBeTruthy();
    const signups = screen.getByTestId("widget-recent-signups");
    expect(within(signups).getByText("Name s1")).toBeTruthy();
    expect(within(signups).queryByText("Mohammad Alfian")).toBeNull();
  });

  it("says all caught up when nobody is waiting for SSM review", () => {
    show({ users: [me] });
    expect(within(screen.getByTestId("widget-ssm-queue")).getByText("All caught up")).toBeTruthy();
  });
});
