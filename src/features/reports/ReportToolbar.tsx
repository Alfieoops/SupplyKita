import { useEffect, useRef, useState } from "react";
import { Download, Printer } from "lucide-react";
import { RANGE_PRESETS, type RangePreset } from "@/lib/dateRange";

export interface CsvOption { label: string; onDownload: () => void }

// Date range, CSV downloads and print, in one row above the report (hidden when printing).
export function ReportToolbar({ preset, onPreset, custom, onCustom, csv }: {
  preset: RangePreset; onPreset: (p: RangePreset) => void;
  custom: { from?: string; to?: string }; onCustom: (c: { from?: string; to?: string }) => void;
  csv: CsvOption[];
}) {
  const [menu, setMenu] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!menu) return;
    // Closes the CSV menu when the user clicks anywhere outside it.
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menu]);
  const input = "px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none";
  return (
    <div className="no-print flex flex-wrap items-center gap-2">
      <label htmlFor="report-range" className="sr-only">Date range</label>
      <select id="report-range" value={preset} onChange={e => onPreset(e.target.value as RangePreset)} className={input}>
        {RANGE_PRESETS.map(p => <option key={p}>{p}</option>)}
      </select>
      {preset === "Custom" && (
        <>
          <input type="date" aria-label="From" value={custom.from ?? ""} onChange={e => onCustom({ ...custom, from: e.target.value })} className={input} />
          <span className="text-gray-400 text-sm">to</span>
          <input type="date" aria-label="To" value={custom.to ?? ""} onChange={e => onCustom({ ...custom, to: e.target.value })} className={input} />
        </>
      )}
      <div className="flex-1" />
      <div className="relative" ref={ref}>
        <button onClick={() => setMenu(m => !m)} aria-haspopup="menu" aria-expanded={menu}
          className="flex items-center gap-2 px-4 py-2 border border-gray-200 bg-white text-sm font-bold rounded-xl hover:bg-gray-50">
          <Download size={14} />Download CSV
        </button>
        {menu && (
          <div role="menu" className="absolute right-0 mt-1 w-56 bg-white border border-gray-100 rounded-xl shadow-lg z-30 py-1">
            {csv.map(o => (
              <button key={o.label} role="menuitem" onClick={() => { setMenu(false); o.onDownload(); }}
                className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">{o.label}</button>
            ))}
          </div>
        )}
      </div>
      <button onClick={() => window.print()} className="flex items-center gap-2 px-4 py-2 bg-[#2C3E50] hover:bg-[#243342] text-white text-sm font-bold rounded-xl">
        <Printer size={14} />Print / Save as PDF
      </button>
    </div>
  );
}
