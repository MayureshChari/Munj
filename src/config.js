// Central, environment-driven configuration.
// Every value can be overridden via Vite env vars (see .env.example).

const env = import.meta.env;

const bool = (v, fallback) => {
  if (v === undefined || v === '') return fallback;
  return String(v).toLowerCase() === 'true';
};
const num = (v, fallback) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : fallback);

// `?mock=0|1` and `?offline=1` URL switches exist for local development only;
// they are ignored in production builds so visitors can never turn on demo data.
const params = new URLSearchParams(typeof window !== 'undefined' && env.DEV ? window.location.search : '');
const qp = (k) => params.get(k);

export const config = {
  useMock: qp('mock') !== null ? qp('mock') !== '0' : bool(env.VITE_USE_MOCK, false),
  // Set VITE_API_BASE_URL (local: http://localhost:4000, production: your Cloudflare Tunnel URL in Vercel).
  // Only during `npm run dev` does it fall back to the local backend.
  apiBaseUrl: (env.VITE_API_BASE_URL || (env.DEV ? 'http://localhost:4000' : '')).replace(/\/+$/, ''),
  apiPrefix: env.VITE_API_PREFIX ?? '/api',
  timeoutMs: num(env.VITE_API_TIMEOUT_MS, 12000),
  matchTimeoutMs: num(env.VITE_MATCH_TIMEOUT_MS, 60000),
  healthIntervalMs: num(env.VITE_HEALTH_INTERVAL_MS, 30000),
  mockOffline: qp('offline') === '1' || bool(env.VITE_MOCK_OFFLINE, false),
  // Selfie search (served by POST /api/match on the laptop). Set VITE_FACE_SEARCH=false to hide it.
  faceSearchEnabled: bool(env.VITE_FACE_SEARCH, true),
  router: env.VITE_ROUTER === 'hash' ? 'hash' : 'browser',
  siteName: env.VITE_SITE_NAME || 'Munj Moments',
  studioName: env.VITE_STUDIO_NAME || 'Rajwada Studios',
  studioPhone: env.VITE_STUDIO_PHONE || '+91 98220 00000',
};

// Endpoint map — change paths here if the laptop backend uses different routes.
export const endpoints = {
  health: () => `/health`,
  timeline: () => `/timeline`,
  photos: () => `/photos`,
  match: () => `/match`,
};
