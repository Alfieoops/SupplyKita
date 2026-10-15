import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import type { DateRange } from "@/lib/dateRange";
import { useReport } from "./useReport";

afterEach(cleanup);

describe("useReport", () => {
  it("never shows the previous range's figures while the new range loads", async () => {
    const pending: ((v: string) => void)[] = [];
    const load = (r: DateRange) => (r.from === null ? Promise.resolve("all-time figures") : new Promise<string>(res => pending.push(res)));
    const { result } = renderHook(() => useReport(load, "All time"));
    await waitFor(() => expect(result.current.data).toBe("all-time figures"));

    act(() => result.current.setPreset("This month"));
    expect(result.current.data).toBeNull();

    act(() => pending[0]("this-month figures"));
    await waitFor(() => expect(result.current.data).toBe("this-month figures"));
  });

  it("keeps nothing from the old range when the new one fails", async () => {
    const load = (r: DateRange) => (r.from === null ? Promise.resolve("all-time figures") : Promise.reject(new Error("offline")));
    const { result } = renderHook(() => useReport(load, "All time"));
    await waitFor(() => expect(result.current.data).toBe("all-time figures"));
    act(() => result.current.setPreset("This month"));
    await waitFor(() => expect(result.current.error).toBe("offline"));
    expect(result.current.data).toBeNull();
  });
});
