'use strict';
/**
 * Time-zone helpers without external libraries.
 * Photos are shown at the venue's wall-clock time (PHOTO_TIMEZONE), so every
 * visitor sees the same hour no matter where their phone is.
 */

const fmtCache = new Map();
function formatter(tz) {
  if (!fmtCache.has(tz)) {
    fmtCache.set(
      tz,
      new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hourCycle: 'h23',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    );
  }
  return fmtCache.get(tz);
}

/** Wall-clock parts of an instant in a time zone. */
function partsInTz(epochMs, tz) {
  const out = {};
  for (const p of formatter(tz).formatToParts(new Date(epochMs))) {
    if (p.type !== 'literal') out[p.type] = Number(p.value);
  }
  return { y: out.year, mo: out.month, d: out.day, h: out.hour % 24, mi: out.minute, s: out.second };
}

/** Offset of the time zone from UTC at that instant, in minutes (e.g. +330 for India). */
function offsetMinutes(epochMs, tz) {
  const t = Math.floor(epochMs / 1000) * 1000;
  const p = partsInTz(t, tz);
  return Math.round((Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - t) / 60000);
}

/** Convert a wall-clock time in a zone to an epoch (handles DST transitions). */
function wallToEpoch({ y, mo, d, h, mi, s }, tz) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  const off1 = offsetMinutes(guess, tz);
  let t = guess - off1 * 60000;
  const off2 = offsetMinutes(t, tz);
  if (off2 !== off1) t = guess - off2 * 60000;
  return t;
}

const pad = (n, l = 2) => String(n).padStart(l, '0');

/** Epoch -> { iso: "2026-11-28T10:42:00+05:30", date: "2026-11-28", hour: 10 } in the zone. */
function formatInTz(epochMs, tz) {
  const p = partsInTz(epochMs, tz);
  const off = offsetMinutes(epochMs, tz);
  const sign = off < 0 ? '-' : '+';
  const a = Math.abs(off);
  const date = `${pad(p.y, 4)}-${pad(p.mo)}-${pad(p.d)}`;
  return {
    iso: `${date}T${pad(p.h)}:${pad(p.mi)}:${pad(p.s)}${sign}${pad(Math.floor(a / 60))}:${pad(a % 60)}`,
    date,
    hour: p.h,
  };
}

/** "+05:30" / "-0700" / "Z" -> minutes, or null. */
function parseOffset(str) {
  if (typeof str !== 'string') return null;
  const s = str.trim();
  if (s === 'Z') return 0;
  const m = /^([+-])(\d{2}):?(\d{2})$/.exec(s);
  if (!m) return null;
  const mins = Number(m[2]) * 60 + Number(m[3]);
  if (mins > 14 * 60) return null;
  return (m[1] === '-' ? -1 : 1) * mins;
}

module.exports = { partsInTz, offsetMinutes, wallToEpoch, formatInTz, parseOffset };
