import { describe, expect, it } from "vitest";
import { fmt } from "./format";

describe("fmt", () => {
  it("formats ringgit with thousands separators and two decimals", () => {
    expect(fmt(2060)).toBe("RM 2,060.00");
    expect(fmt(0.55)).toBe("RM 0.55");
  });
});
