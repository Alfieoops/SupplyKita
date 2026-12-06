import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { toast } from "sonner";
import { NotificationBell } from "./NotificationBell";

vi.mock("sonner", () => ({ toast: vi.fn() }));

afterEach(cleanup);
const n = (id: string, read: boolean) => ({ id, type: "order_placed", title: `New order ORD-${id}`, body: "From Maju Bina", link: `/supplier/fulfillment?order=ORD-${id}`, readAt: read ? "2026-10-17T00:00:00Z" : undefined, createdAt: "2026-10-17T00:00:00Z" });

describe("NotificationBell", () => {
  it("shows no badge when everything is read", () => {
    render(<NotificationBell notifications={[n("1", true)]} onMarkRead={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Notifications" }).textContent).not.toMatch(/\d/);
  });

  it("counts unread notifications", () => {
    render(<NotificationBell notifications={[n("1", false), n("2", false), n("3", true)]} onMarkRead={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Notifications" }).textContent).toContain("2");
  });

  it("marks everything read", () => {
    const onMarkRead = vi.fn();
    render(<NotificationBell notifications={[n("1", false)]} onMarkRead={onMarkRead} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(screen.getByRole("button", { name: "Mark all as read" }));
    expect(onMarkRead).toHaveBeenCalledWith();
  });

  it("opens a notification", () => {
    const onOpen = vi.fn();
    render(<NotificationBell notifications={[n("7", false)]} onMarkRead={vi.fn()} onOpen={onOpen} />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    fireEvent.click(screen.getByText("New order ORD-7"));
    expect(onOpen).toHaveBeenCalledWith(expect.objectContaining({ id: "7" }));
  });

  it("says when there is nothing", () => {
    render(<NotificationBell notifications={[]} onMarkRead={vi.fn()} onOpen={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Notifications" }));
    expect(screen.getByText("You're all caught up")).toBeTruthy();
  });
});

describe("NotificationBell pop-ups (V2 Stage 5)", () => {
  it("shows a pop-up only for notifications that arrive after it loads, and counts them in the tab title", () => {
    const spy = vi.mocked(toast);
    const { rerender } = render(<NotificationBell notifications={[n("1", false)]} onMarkRead={vi.fn()} onOpen={vi.fn()} />);
    expect(spy).not.toHaveBeenCalled();
    rerender(<NotificationBell notifications={[n("2", false), n("1", false)]} onMarkRead={vi.fn()} onOpen={vi.fn()} />);
    expect(spy).toHaveBeenCalledWith("New order ORD-2", expect.objectContaining({ description: "From Maju Bina" }));
    expect(document.title).toMatch(/^\(2\) /);
  });
});
