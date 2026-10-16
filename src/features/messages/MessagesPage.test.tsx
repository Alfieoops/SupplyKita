import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { Conversation, User } from "@/types/domain";

const delay = (ms: number) => new Promise(r => setTimeout(r, ms));
vi.mock("@/lib/api/messages", () => ({
  // Conversation A answers slowly, B quickly: A's late answer must not overwrite B's thread.
  listMessages: vi.fn(async (id: string) => {
    await delay(id === "A" ? 120 : 10);
    return [{ id: `${id}1`, conversationId: id, senderId: "x", kind: "text", body: `Message in ${id}`, createdAt: "2026-10-18T00:00:00Z", readAt: "2026-10-18T00:00:00Z" }];
  }),
  markConversationRead: vi.fn(async () => {}),
  sendMessage: vi.fn(async () => {}),
  subscribeToConversation: vi.fn(() => () => {}),
  getAttachmentUrl: vi.fn(async () => ""),
}));
vi.mock("@/lib/api/quotes", () => ({ listQuotes: vi.fn(async () => []) }));
const toastError = vi.fn();
vi.mock("sonner", () => ({ toast: { error: (...a: unknown[]) => toastError(...a), success: vi.fn() } }));

import { MessagesPage } from "./MessagesPage";

afterEach(cleanup);
Element.prototype.scrollIntoView = vi.fn(); // not implemented by jsdom
const me = { id: "me", role: "contractor", name: "Me", company: "Co", email: "e", status: "Active" } as User;
const conv = (id: string, name: string): Conversation => ({ id, supplierId: "s" + id, contractorId: "me", otherParty: name, unread: 0 });

describe("MessagesPage", () => {
  it("shows the selected conversation even if an earlier one answers later", async () => {
    render(<MessagesPage me={me} conversations={[conv("A", "Alpha Supplies"), conv("B", "Beta Supplies")]} onSelect={vi.fn()} onRead={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Alpha Supplies/ }));
    fireEvent.click(screen.getByRole("button", { name: /Beta Supplies/ }));
    await waitFor(() => expect(screen.getByTestId("thread").textContent).toContain("Message in B"));
    await delay(200);
    expect(screen.getByTestId("thread").textContent).not.toContain("Message in A");
  });

  it("says so when a conversation's messages can't be loaded", async () => {
    const api = await import("@/lib/api/messages");
    vi.mocked(api.listMessages).mockRejectedValueOnce(new Error("offline"));
    render(<MessagesPage me={me} conversations={[conv("C", "Gamma Supplies")]} onSelect={vi.fn()} onRead={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: /Gamma Supplies/ }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith("Couldn't load messages"));
  });
});
