import { fmtDayShort, fmtHour } from '../lib/time';

function Select({ label, value, onChange, children }) {
  return (
    <label className="relative min-w-0 flex-1 sm:flex-none">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={onChange}
        className="h-11 w-full cursor-pointer appearance-none rounded-full border-2 border-night bg-cream-50 pl-3.5 pr-9 text-sm font-bold text-night focus:outline-none focus:ring-2 focus:ring-peach-400 sm:w-48"
      >
        {children}
      </select>
      <svg viewBox="0 0 24 24" className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-night" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
    </label>
  );
}

/** Two dropdowns: Day and Time. timeline = { days: [{ date, count, hours }] } */
export default function TimeFilter({ timeline, date, hour, onChange, dark = false }) {
  if (!timeline?.days?.length) return null;
  const scope = date ? timeline.days.filter((d) => d.date === date) : timeline.days;
  const counts = {};
  for (const d of scope) for (const [h, n] of Object.entries(d.hours)) counts[h] = (counts[h] || 0) + n;
  const hours = Object.keys(timeline.days.reduce((a, d) => ({ ...a, ...d.hours }), {})).map(Number).sort((a, b) => a - b);
  // One event day: the Day list offers just that date (no "All days").
  const oneDay = timeline.days.length === 1;
  const active = (!oneDay && date) || hour != null;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select label="Day" value={oneDay ? timeline.days[0].date : date || ''} onChange={(e) => onChange({ date: e.target.value || null, hour })}>
        {!oneDay && <option value="">All days</option>}
        {timeline.days.map((d) => <option key={d.date} value={d.date}>{fmtDayShort(d.date)}</option>)}
      </Select>
      <Select label="Time" value={hour ?? ''} onChange={(e) => onChange({ date, hour: e.target.value === '' ? null : Number(e.target.value) })}>
        <option value="">Any time</option>
        {hours.map((h) => <option key={h} value={h} disabled={!counts[h]}>{fmtHour(h)} ({counts[h] || 0})</option>)}
      </Select>
      {active && (
        <button onClick={() => onChange({ date: null, hour: null })} className={`h-11 px-2 text-sm font-bold underline underline-offset-4 ${dark ? 'text-peach-300' : 'text-peach-600'}`}>Clear</button>
      )}
    </div>
  );
}
