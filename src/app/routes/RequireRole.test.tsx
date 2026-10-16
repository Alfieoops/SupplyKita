import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";

vi.mock("@/app/state/AppState", () => ({ useAppState: () => ({ authReady: true, currentUser: null }) }));
import { RequireRole } from "./RequireRole";

function ShowFrom() {
  return <p>{(useLocation().state as { from?: string } | null)?.from}</p>;
}

describe("RequireRole", () => {
  it("remembers the whole bookmarked link, query included, when sending a signed-out visitor to login", () => {
    render(
      <MemoryRouter initialEntries={["/supplier/fulfillment?order=ORD-1035"]}>
        <Routes>
          <Route path="/login" element={<ShowFrom />} />
          <Route element={<RequireRole role="supplier" />}><Route path="/supplier/fulfillment" element={<p>page</p>} /></Route>
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByText("/supplier/fulfillment?order=ORD-1035")).toBeTruthy();
  });
});
