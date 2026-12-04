import { fmtDayShort, fmtHour } from '../lib/time';

const chip = (on, off) =>
  `chip shrink-0 border-2 !px-3.5 !py-1.5 text-sm font-bold ${off ? 'cursor-not-allowed border-skin-200 bg-transparent text-ink-400' : on ? 'border-night bg-night text-cream-50' : 'border-night bg-white text-night active:bg-peach-100'}`;

/** Find photos by time: pick a day, then an hour. `timeline` = { days: [{ date, count, hours }] } */
export default function TimeBar({ timeline, date, hour, onChange }) {
  if (!timeline?.days?.length) return null;
  const days = timeline.days;
  const scope = date ? days.filter((d) => d.date === date) : days;
  const counts = {};
  for (const d of scope) for (const [h, n] of Object.entries(d.hours)) counts[h] = (counts[h] || 0) + n;
  const all = Object.keys(timeline.days.reduce((a, d) => ({ ...a, ...d.hours }), {})).map(Number).sort((a, b) => a - b);
  const hours = all.length ? Array.from({ length: all[all.length - 1] - all[0] + 1 }, (_, i) => all[0] + i) : [];

  return (
    <div className="sticky top-0 z-30 -mx-4 border-b-2 border-night bg-cream-50/95 px-4 pb-2 pt-[calc(0.5rem+env(safe-area-inset-top))] backdrop-blur sm:-mx-8 sm:px-8">
      <div className="mx-auto max-w-6xl space-y-2">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Day">
          <button role="tab" aria-selected={!date} onClick={() => onChange({ date: null, hour })} className={chip(!date)}>All days</button>
          {days.map((d) => (
            <button key={d.date} role="tab" aria-selected={date === d.date} onClick={() => onChange({ date: d.date, hour })} className={chip(date === d.date)}>
              {fmtDayShort(d.date)} <span className="ml-1 font-medium opacity-60">{d.count}</span>
            </button>
          ))}
        </div>
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="tablist" aria-label="Hour">
          <button role="tab" aria-selected={hour == null} onClick={() => onChange({ date, hour: null })} className={chip(hour == null)}>Any time</button>
          {hours.map((h) => {
            const n = counts[h] || 0;
            return (
              <button key={h} role="tab" aria-selected={hour === h} disabled={!n} onClick={() => onChange({ date, hour: h })} className={chip(hour === h, !n)}>
                {fmtHour(h)}{n > 0 && <span className="ml-1 font-medium opacity-60">{n}</span>}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
