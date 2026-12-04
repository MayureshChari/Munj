import { config } from '../config';
import { ServerOfflineError } from './http';
import { buildTimeline, wall } from '../lib/time';
import { mockPhoto } from './mockArt';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const DAYS = ['2026-11-28', '2026-11-29'];
const PER_DAY = 210; // 420 demo photos in total
const RATIOS = [0.75, 1, 1.5, 0.66, 1.33, 0.8, 1.78, 0.56, 1.2, 0.9];

// Busy in the morning ceremony, midday lunch, and the evening programme.
const HOUR_WEIGHTS = { 6: 3, 7: 8, 8: 14, 9: 18, 10: 16, 11: 12, 12: 9, 13: 6, 14: 3, 15: 3, 16: 6, 17: 10, 18: 14, 19: 16, 20: 12, 21: 6 };

function buildAll() {
  const hours = Object.entries(HOUR_WEIGHTS).flatMap(([h, n]) => Array(n).fill(+h));
  const out = [];
  DAYS.forEach((date, di) => {
    for (let i = 0; i < PER_DAY; i++) {
      const k = di * PER_DAY + i;
      const hour = hours[(i * 7 + di * 3) % hours.length];
      const minute = (i * 13 + di * 7) % 60;
      const isVideo = k % 14 === 6;
      const ratio = isVideo ? 1.78 : RATIOS[(k * 3) % RATIOS.length];
      const w = ratio >= 1 ? 1200 : 800;
      const h = Math.round(w / ratio);
      const name = `${isVideo ? 'VID' : 'IMG'}_${String(1001 + k * 2).padStart(4, '0')}`;
      const src = mockPhoto({ seed: k + 1, w, h, hour });
      out.push({
        id: `p${k}`, type: isVideo ? 'video' : 'photo', thumbUrl: src, previewUrl: src, originalUrl: src,
        filename: `${name}.svg`, width: w, height: h,
        takenAt: `${date}T${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}:00+05:30`,
      });
    }
  });
  return out.sort((a, b) => a.takenAt.localeCompare(b.takenAt));
}

let cache;
const all = () => (cache ||= buildAll());
const guard = () => { if (config.mockOffline) throw new ServerOfflineError(); };

export const mockApi = {
  async health() { await wait(250); guard(); return { status: 'ok' }; },
  async timeline() { await wait(200); guard(); return buildTimeline(all()); },
  async listPhotos({ date, hour, cursor = 0, limit = 120 } = {}) {
    await wait(250); guard();
    const list = all().filter((p) => {
      const w = wall(p.takenAt);
      return (!date || w.date === date) && (hour == null || w.hour === +hour);
    });
    const start = +cursor || 0;
    const photos = list.slice(start, start + limit);
    return { photos, total: list.length, nextCursor: start + limit < list.length ? String(start + limit) : null };
  },
  async matchFace(selfieBlob, { onProgress } = {}) {
    guard();
    const steps = ['Uploading selfie', 'Detecting face', 'Searching the album', 'Gathering your moments'];
    for (let i = 0; i < steps.length; i++) { onProgress?.({ step: i }); await wait(600); }
    // DEMO ONLY: placeholder photos contain no real faces, so this returns a
    // stable pseudo-random subset. The real backend does the face matching.
    const matches = all().filter((_, i) => (i * 5 + (selfieBlob?.size || 0)) % 9 < 2);
    return { matches, total: all().length };
  },
};
