// Money format used everywhere, e.g. 1250 → "RM 1,250.00".
export const fmt = (n: number) => "RM " + n.toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
