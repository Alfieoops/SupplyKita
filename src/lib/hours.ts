// Opening hours are always evaluated in Malaysia time (Asia/Kuching, UTC+8),
// whatever time zone the viewer's computer is in.

export type WeeklyHours = { weekday: number; opensAt: string | null; closesAt: string | null; isClosed: boolean }[];

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// weekday follows JavaScript: 0 = Sunday … 6 = Saturday.
export const DEFAULT_HOURS: WeeklyHours = DAYS.map((_, weekday) => ({
  weekday,
  opensAt: weekday === 0 ? null : "08:00",
  closesAt: weekday === 0 ? null : weekday === 6 ? "13:00" : "17:00",
  isClosed: weekday === 0,
}));

// The weekday and minutes since midnight right now in Malaysian time.
function malaysiaNow(now: Date): { weekday: number; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kuching", weekday: "short", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find(p => p.type === type)!.value;
  return { weekday: DAYS.indexOf(get("weekday")), minutes: Number(get("hour")) * 60 + Number(get("minute")) };
}

// "08:30" → 510 minutes since midnight.
const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));

// "13:00" → "1:00 pm".
function formatTime(hhmm: string): string {
  const m = toMinutes(hhmm);
  const h = Math.floor(m / 60), min = m % 60;
  return `${h % 12 || 12}:${String(min).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

// Open / closed label for a supplier, e.g. "Open · closes 5:00 pm" or "Closed · opens Mon 8:00 am".
export function openStatus(hours: WeeklyHours, now: Date): { open: boolean; label: string } {
  if (hours.length === 0) return { open: false, label: "Hours not set" };
  const { weekday, minutes } = malaysiaNow(now);
  const byDay = new Map(hours.map(h => [h.weekday, h]));
  // True when the supplier opens on that weekday.
  const isOpenDay = (d: number) => { const h = byDay.get(d); return !!h && !h.isClosed && !!h.opensAt && !!h.closesAt; };

  if (isOpenDay(weekday)) {
    const today = byDay.get(weekday)!;
    if (minutes >= toMinutes(today.opensAt!) && minutes < toMinutes(today.closesAt!)) {
      return { open: true, label: `Open · closes ${formatTime(today.closesAt!)}` };
    }
    if (minutes < toMinutes(today.opensAt!)) return { open: false, label: `Closed · opens ${formatTime(today.opensAt!)}` };
  }
  for (let ahead = 1; ahead <= 7; ahead++) {
    const d = (weekday + ahead) % 7;
    if (isOpenDay(d)) return { open: false, label: `Closed · opens ${DAYS[d]} ${formatTime(byDay.get(d)!.opensAt!)}` };
  }
  return { open: false, label: "Closed" };
}
