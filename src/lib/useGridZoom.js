import { useCallback, useEffect, useRef, useState } from 'react';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/**
 * Gallery-style zoom for a photo grid (like Samsung Gallery):
 *  - pinch out / spread fingers  -> bigger photos, fewer columns
 *  - pinch in                    -> smaller photos, more columns
 *  - Ctrl + mouse wheel / trackpad pinch on desktop
 *  - zoomIn() / zoomOut() for +/- buttons
 * Attach `ref` to the element that holds the grid.
 */
export function useGridZoom(storageKey, { mobileDefault = 2, desktopDefault = 5 } = {}) {
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const min = 2;
  const max = isMobile ? 6 : 10;

  const [cols, setCols] = useState(() => {
    let saved = null;
    try {
      saved = Number(localStorage.getItem(storageKey));
    } catch {
      /* storage unavailable */
    }
    return clamp(saved || (isMobile ? mobileDefault : desktopDefault), min, max);
  });
  const [pulse, setPulse] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, String(cols));
    } catch {
      /* ignore */
    }
    setPulse(true);
    const t = setTimeout(() => setPulse(false), 140);
    return () => clearTimeout(t);
  }, [cols, storageKey]);

  // fewer columns = larger photos
  const zoomIn = useCallback(() => setCols((c) => clamp(c - 1, min, max)), [max]);
  const zoomOut = useCallback(() => setCols((c) => clamp(c + 1, min, max)), [max]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;

    let startDist = null;
    const dist = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);

    const onStart = (e) => {
      if (e.touches.length === 2) startDist = dist(e.touches);
    };
    const onMove = (e) => {
      if (e.touches.length !== 2 || !startDist) return;
      e.preventDefault();
      const ratio = dist(e.touches) / startDist;
      if (ratio > 1.3) {
        zoomIn();
        startDist = dist(e.touches);
      } else if (ratio < 0.77) {
        zoomOut();
        startDist = dist(e.touches);
      }
    };
    const onEnd = (e) => {
      if (e.touches.length < 2) startDist = null;
    };

    let acc = 0;
    const onWheel = (e) => {
      if (!e.ctrlKey && !e.metaKey) return; // normal scrolling untouched
      e.preventDefault();
      acc += e.deltaY;
      if (acc <= -40) {
        zoomIn();
        acc = 0;
      } else if (acc >= 40) {
        zoomOut();
        acc = 0;
      }
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
      el.removeEventListener('wheel', onWheel);
    };
  }, [zoomIn, zoomOut]);

  const gap = cols >= 5 ? 8 : 14;
  const radius = cols >= 5 ? 4 : 10;

  return { ref, cols, min, max, zoomIn, zoomOut, pulse, gap, radius };
}
