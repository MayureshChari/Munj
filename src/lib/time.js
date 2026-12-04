// Photo times are treated as the wall-clock time at the venue (the part of the
// ISO string before the offset), so every visitor sees the same hour no matter
// which time zone their phone is in.
const RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/;

export function wall(iso) {
  const m = RE.exec(iso || '');
  return m ? { date: m[1], hour: +m[2], minute: +m[3] } : null;
}

export const fmtHour = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;
export const fmtTime = (iso) => {
  const w = wall(iso);
  if (!w) return '';
  return `${w.hour % 12 || 12}:${String(w.minute).padStart(2, '0')} ${w.hour < 12 ? 'AM' : 'PM'}`;
};
const day = (date, opts) => new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', opts);
export const fmtDayShort = (date) => day(date, { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtDayLong = (date) => day(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** { total, days: [{ date, count, hours: { 7: 12, 8: 30 } }] } from a list of photos. */
export function buildTimeline(photos) {
  const days = new Map();
  for (const p of photos) {
    const w = wall(p.takenAt);
    if (!w) continue;
    if (!days.has(w.date)) days.set(w.date, { date: w.date, count: 0, hours: {} });
    const d = days.get(w.date);
    d.count += 1;
    d.hours[w.hour] = (d.hours[w.hour] || 0) + 1;
  }
  return { total: photos.length, days: [...days.values()].sort((a, b) => a.date.localeCompare(b.date)) };
}

/** Consecutive photos (already sorted by time) grouped by day + hour. */
export function groupByHour(photos) {
  const out = [];
  for (const p of photos) {
    const w = wall(p.takenAt);
    const key = w ? `${w.date}-${w.hour}` : 'unknown';
    const last = out[out.length - 1];
    if (last && last.key === key) last.items.push(p);
    else out.push({ key, date: w?.date, hour: w?.hour, items: [p] });
  }
  return out;
}
