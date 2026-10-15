import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RatingModal } from "./RatingModal";

afterEach(cleanup);

describe("RatingModal", () => {
  it("shows why saving failed and keeps the modal open", async () => {
    const onClose = vi.fn();
    const onSubmit = vi.fn(async () => { throw new Error("You have already rated this order"); });
    render(<RatingModal orderId="ORD-1" onClose={onClose} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "4 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Rating" }));
    expect(await screen.findByText("You have already rated this order")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("can't be submitted twice while saving", async () => {
    let finish!: () => void;
    const onSubmit = vi.fn(() => new Promise<void>(r => { finish = r; }));
    render(<RatingModal orderId="ORD-1" onClose={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.click(screen.getByRole("button", { name: "5 stars" }));
    fireEvent.click(screen.getByRole("button", { name: "Submit Rating" }));
    fireEvent.click(screen.getByRole("button", { name: /Saving|Submit Rating/ }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    finish();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
  });
});
