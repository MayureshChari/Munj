import { config } from '../config';

export class ServerOfflineError extends Error {
  constructor(message = 'The photo server is not reachable right now.') {
    super(message);
    this.name = 'ServerOfflineError';
    this.offline = true;
  }
}

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

/** Turn a backend-relative path ("/media/..") into an absolute URL on the tunnel host. */
export function resolveUrl(url) {
  if (!url) return url;
  if (/^(https?:|data:|blob:)/i.test(url)) return url;
  const path = url.startsWith('/') ? url : `/${url}`;
  return `${config.apiBaseUrl}${path}`;
}

/**
 * fetch() wrapper with timeout + offline detection.
 * Network failures, timeouts and Cloudflare "origin down" responses (502/503/504/521-530)
 * are all reported as ServerOfflineError so the UI can show the offline screen.
 */
export async function request(path, { method = 'GET', body, timeoutMs = config.timeoutMs, signal } = {}) {
  if (!config.apiBaseUrl) throw new ServerOfflineError('No backend URL configured (VITE_API_BASE_URL).');

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort('timeout'), timeoutMs);
  if (signal) signal.addEventListener('abort', () => controller.abort(signal.reason), { once: true });

  let res;
  try {
    res = await fetch(`${config.apiBaseUrl}${config.apiPrefix}${path}`, {
      method,
      body,
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      // Cloudflare Access cookies (if you protect the tunnel) need credentials:
      credentials: 'omit',
    });
  } catch (err) {
    if (signal?.aborted) throw err;
    throw new ServerOfflineError();
  } finally {
    clearTimeout(timer);
  }

  const offlineStatuses = [502, 503, 504, 520, 521, 522, 523, 524, 525, 526, 527, 530, 1033];
  if (offlineStatuses.includes(res.status)) throw new ServerOfflineError();

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Cloudflare error pages are HTML — treat as offline.
    if (!res.ok) throw new ServerOfflineError();
    throw new ApiError('Unexpected response from server', res.status, text);
  }

  if (!res.ok) throw new ApiError(data?.message || `Request failed (${res.status})`, res.status, data);
  return data;
}
