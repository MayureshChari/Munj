import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { api } from '../api';
import { config } from '../config';

const Ctx = createContext(null);

/**
 * Tracks whether the laptop backend is reachable.
 * status: 'checking' | 'online' | 'offline'
 */
export function ServerStatusProvider({ children }) {
  const [status, setStatus] = useState('checking');
  const [lastChecked, setLastChecked] = useState(null);
  const busy = useRef(false);

  const check = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      await api.health();
      setStatus('online');
    } catch {
      setStatus('offline');
    } finally {
      busy.current = false;
      setLastChecked(new Date());
    }
  }, []);

  const reportOffline = useCallback(() => setStatus('offline'), []);

  useEffect(() => {
    check();
    // Poll more often while offline so the site recovers on its own.
    const id = setInterval(check, status === 'offline' ? 10000 : config.healthIntervalMs);
    const onOnline = () => check();
    window.addEventListener('online', onOnline);
    return () => {
      clearInterval(id);
      window.removeEventListener('online', onOnline);
    };
  }, [check, status]);

  return <Ctx.Provider value={{ status, lastChecked, check, reportOffline }}>{children}</Ctx.Provider>;
}

export const useServerStatus = () => useContext(Ctx);
