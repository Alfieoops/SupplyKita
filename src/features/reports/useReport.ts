import { useEffect, useState } from "react";
import { rangeFor, type DateRange, type RangePreset } from "@/lib/dateRange";

// Range state plus a report loaded for it; reloads whenever the range changes.
export function useReport<T>(load: (range: DateRange) => Promise<T>, initial: RangePreset = "This year") {
  const [preset, setPreset] = useState<RangePreset>(initial);
  const [custom, setCustom] = useState<{ from?: string; to?: string }>({});
  const range = rangeFor(preset, new Date(), custom);
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    // Drop the previous range's figures so they can't be shown or exported under the new range.
    setData(null);
    setError("");
    load(range).then(d => { if (live) setData(d); }).catch(e => { if (live) setError(e instanceof Error ? e.message : "The report could not be loaded."); });
    return () => { live = false; };
  }, [range.from, range.to]); // eslint-disable-line react-hooks/exhaustive-deps
  return { preset, setPreset, custom, setCustom, range, data, error };
}
