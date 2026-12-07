/**
 * Single entry point for all data access (mock demo or the real laptop backend).
 *
 * ── Backend contract (one album, no names, photos carry a capture time) ──
 *  GET  {prefix}/health    -> { status: "ok" }
 *  GET  {prefix}/timeline  -> { total, days: [{ date: "2026-11-28", count, hours: { "7": 12, "8": 30 } }] }
 *  GET  {prefix}/photos?date=YYYY-MM-DD&hour=0-23&limit=120&cursor=...
 *                          -> { photos: Media[], total, nextCursor: string|null }   (sorted oldest first;
 *                             date and hour are optional filters, hour is the venue's local hour)
 *  POST {prefix}/match     multipart "selfie" (JPEG) -> { matches: Media[], total }
 *
 *  Media = { id, type: "photo"|"video", thumbUrl, previewUrl?, originalUrl, filename,
 *            width?, height?, takenAt: "2026-11-28T10:42:00+05:30", confidence? }
 *  URLs may be absolute or relative to VITE_API_BASE_URL. Serve originals with
 *  `Content-Disposition: attachment` and CORS headers for the site's origin.
 */
import { config, endpoints } from '../config';
import { ApiError, request, resolveUrl } from './http';
import { mockApi } from './mock';

const normMedia = (m) => ({
  ...m,
  type: m.type || 'photo',
  thumbUrl: resolveUrl(m.thumbUrl),
  previewUrl: resolveUrl(m.previewUrl || m.thumbUrl),
  originalUrl: resolveUrl(m.originalUrl),
});

const liveApi = {
  health: () => request(endpoints.health(), { timeoutMs: Math.min(config.timeoutMs, 8000) }),
  timeline: () => request(endpoints.timeline()),
  async listPhotos({ date, hour, cursor, limit = 120 } = {}) {
    const q = new URLSearchParams({ limit });
    if (date) q.set('date', date);
    if (hour != null) q.set('hour', hour);
    if (cursor) q.set('cursor', cursor);
    const data = await request(`${endpoints.photos()}?${q}`);
    return { ...data, photos: (data.photos || []).map(normMedia) };
  },
  async matchFace(selfieBlob, { onProgress, signal } = {}) {
    if (!config.faceSearchEnabled) throw new ApiError('Face search is coming soon.', 501);
    const form = new FormData();
    form.append('selfie', selfieBlob, 'selfie.jpg');
    onProgress?.({ step: 0 });
    const t = setTimeout(() => onProgress?.({ step: 2 }), 1500);
    try {
      const data = await request(endpoints.match(), { method: 'POST', body: form, timeoutMs: config.matchTimeoutMs, signal });
      onProgress?.({ step: 3 });
      return { ...data, matches: (data.matches || []).map(normMedia) };
    } finally {
      clearTimeout(t);
    }
  },
};

// Face search is disabled for now: never reach the demo matcher (or the server) from the UI.
const guardedMock = { ...mockApi, matchFace: liveApi.matchFace };
export const api = config.useMock ? guardedMock : liveApi;
export { ServerOfflineError, ApiError } from './http';
