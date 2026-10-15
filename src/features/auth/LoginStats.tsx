import type { PublicStats } from "@/lib/api/reports";
import { fmtPct } from "@/features/reports/format";

export function compactRinggit(n: number): string {
  if (n >= 1_000_000) return `RM ${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (n >= 1_000) return `RM ${(n / 1_000).toFixed(1).replace(/\.0$/, "")}k`;
  return `RM ${Math.round(n)}`;
}

// Live platform figures from public_stats(); "—" until they arrive, never invented numbers.
export function LoginStats({ stats }: { stats: PublicStats | null }) {
  const tiles: [string, string][] = [
    [stats ? String(stats.verified_suppliers) : "—", "Verified Suppliers"],
    [stats ? compactRinggit(stats.delivered_value) : "—", "Delivered Value"],
    [stats ? fmtPct(stats.on_time_rate) : "—", "On-Time Delivery"],
  ];
  return (
    <div className="relative grid grid-cols-3 gap-4">
      {tiles.map(([v, l]) => (
        <div key={l} className="bg-white/8 rounded-xl p-4 border border-white/10">
          <p className="text-2xl font-extrabold text-[#F1C40F]">{v}</p>
          <p className="text-xs text-white/50 mt-1">{l}</p>
        </div>
      ))}
    </div>
  );
}
