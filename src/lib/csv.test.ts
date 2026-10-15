import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

const cols = [{ key: "name", label: "Name" }, { key: "qty", label: "Qty" }];

describe("toCsv", () => {
  it("starts with a byte-order mark so Excel reads UTF-8", () => {
    expect(toCsv([], cols).startsWith("﻿Name,Qty")).toBe(true);
  });
  it("quotes commas, quotes and newlines", () => {
    expect(toCsv([{ name: 'a "b", c', qty: 1 }], cols)).toBe('﻿Name,Qty\r\n"a ""b"", c",1');
    expect(toCsv([{ name: "two\nlines", qty: 2 }], cols)).toContain('"two\nlines",2');
  });
  it("neutralises text that a spreadsheet would run as a formula", () => {
    expect(toCsv([{ name: "=SUM(A1)", qty: 1 }], cols)).toContain("'=SUM(A1),1");
    expect(toCsv([{ name: "@cmd", qty: 1 }], cols)).toContain("'@cmd,1");
  });
  it("leaves real numbers alone and blanks empty values", () => {
    expect(toCsv([{ name: null, qty: -5 }], cols)).toBe("﻿Name,Qty\r\n,-5");
  });
});
