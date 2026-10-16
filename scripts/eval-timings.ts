// npm run eval:timings -- --from YYYY-MM-DD --to YYYY-MM-DD
// Exports order and quote timings recorded by the database to evaluation-timings-<from>-<to>.csv.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { toCsv, type TimingRow } from "./eval-timings-csv";

const arg = (name: string) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : undefined; };
const from = arg("from"), to = arg("to");
const isDate = (d?: string) => !!d && /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d));
if (!isDate(from) || !isDate(to)) {
  console.error("Usage: npm run eval:timings -- --from YYYY-MM-DD --to YYYY-MM-DD");
  process.exit(1);
}

const sql = readFileSync("supabase/scripts/eval-timings.sql", "utf8").replaceAll(":from", from!).replaceAll(":to", to!);
// Passed as a file: query text starting with "--" would be read as a command-line flag.
const dir = mkdtempSync(join(tmpdir(), "eval-timings-"));
writeFileSync(join(dir, "q.sql"), sql);
let out: string;
try { out = execFileSync("npx", ["supabase", "db", "query", "--linked", "-f", join(dir, "q.sql")], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }); }
finally { rmSync(dir, { recursive: true, force: true }); }
type Raw = { kind: "order" | "quote"; ref: string; contractor: string; supplier: string; started: string; accepted: string | null;
  delivered: string | null; minutes_to_accept: number | null; rounds: number | null };
const rows: TimingRow[] = (JSON.parse(out).rows as Raw[]).map(r => ({
  kind: r.kind, ref: r.ref, contractor: r.contractor, supplier: r.supplier, started: r.started, accepted: r.accepted,
  delivered: r.delivered, minutesToAccept: r.minutes_to_accept, rounds: r.rounds,
}));
const file = `evaluation-timings-${from}-${to}.csv`;
writeFileSync(file, toCsv(rows));
console.log(`Wrote ${file} (${rows.length} rows)`);
