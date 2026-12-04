// Central, environment-driven configuration.
// Every value can be overridden via Vite env vars (see .env.example).

const env = import.meta.env;

const bool = (v, fallback) => {
  if (v === undefined || v === '') return fallback;
  return String(v).toLowerCase() === 'true';
};
const num = (v, fallback) => (Number.isFinite(Number(v)) && v !== '' && v !== undefined ? Number(v) : fallback);

// Allow `?mock=0|1` and `?offline=1` in the URL for quick testing without rebuilding.
const params = new URLSearchParams(typeof window !== 'undefined' ? window.location.search : '');
const qp = (k) => params.get(k);

export const config = {
  useMock: qp('mock') !== null ? qp('mock') !== '0' : bool(env.VITE_USE_MOCK, true),
  apiBaseUrl: (env.VITE_API_BASE_URL || '').replace(/\/+$/, ''),
  apiPrefix: env.VITE_API_PREFIX ?? '/api',
  timeoutMs: num(env.VITE_API_TIMEOUT_MS, 12000),
  matchTimeoutMs: num(env.VITE_MATCH_TIMEOUT_MS, 60000),
  healthIntervalMs: num(env.VITE_HEALTH_INTERVAL_MS, 30000),
  mockOffline: qp('offline') === '1' || bool(env.VITE_MOCK_OFFLINE, false),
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
