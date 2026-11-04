import type { WeeklyHours } from "@/lib/hours";

const ORDER = [1, 2, 3, 4, 5, 6, 0];
const NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

// Checks the opening hours: on open days the closing time must be after the opening time.
export function hoursError(hours: WeeklyHours): string | null {
  const bad = hours.find(h => !h.isClosed && (!h.opensAt || !h.closesAt || h.opensAt >= h.closesAt));
  return bad ? `${NAMES[bad.weekday]}: closing time must be after opening time.` : null;
}

// Opening hours editor: one row per weekday with open/close times and a "Closed" tick box.
export function HoursEditor({ hours, onChange }: { hours: WeeklyHours; onChange: (h: WeeklyHours) => void }) {
  // Changes one weekday's times or closed setting.
  const update = (weekday: number, patch: Partial<WeeklyHours[number]>) =>
    onChange(hours.map(h => (h.weekday === weekday ? { ...h, ...patch } : h)));
  return (
    <div className="divide-y divide-gray-50">
      {ORDER.map(d => {
        const h = hours.find(x => x.weekday === d)!;
        return (
          <div key={d} className="flex items-center gap-3 py-2.5">
            <label className="flex items-center gap-2 w-36 text-sm font-semibold text-gray-700">
              <input type="checkbox" aria-label={`${NAMES[d]} open`} checked={!h.isClosed}
                onChange={e => update(d, e.target.checked
                  ? { isClosed: false, opensAt: h.opensAt ?? "08:00", closesAt: h.closesAt ?? "17:00" }
                  : { isClosed: true })} />
              {NAMES[d]}
            </label>
            {h.isClosed ? (
              <span className="text-xs text-gray-400">Closed</span>
            ) : (
              <div className="flex items-center gap-2 text-sm">
                <input type="time" aria-label={`${NAMES[d]} opens`} value={h.opensAt ?? ""} onChange={e => update(d, { opensAt: e.target.value })}
                  className="px-2 py-1.5 border border-gray-200 rounded-lg bg-[#F4F7F6] focus:outline-none" />
                <span className="text-gray-400">to</span>
                <input type="time" aria-label={`${NAMES[d]} closes`} value={h.closesAt ?? ""} onChange={e => update(d, { closesAt: e.target.value })}
                  className="px-2 py-1.5 border border-gray-200 rounded-lg bg-[#F4F7F6] focus:outline-none" />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
