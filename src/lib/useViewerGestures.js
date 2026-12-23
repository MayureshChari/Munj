import { useEffect, useRef } from 'react';

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const buzz = () => navigator.vibrate?.(8);

/**
 * Phone gestures for the full-screen viewer:
 *   swipe left / right -> next / previous (the photo follows the finger)
 *   pull down          -> close
 *   pinch / double-tap -> zoom, then drag to look around
 * Attach `area` to the touch surface and `layer` to the element that holds the photo.
 */
export function useViewerGestures({ id, onNext, onPrev, onClose }) {
  const area = useRef(null);
  const layer = useRef(null);
  const actions = useRef({});
  actions.current = { onNext, onPrev, onClose };
  const view = useRef({ s: 1, x: 0, y: 0 });
  const enterFrom = useRef(0);

  const paint = (x, y, s, animate, opacity = 1) => {
    const el = layer.current;
    if (!el) return;
    el.style.transition = animate ? 'transform .22s ease-out, opacity .22s ease-out' : 'none';
    el.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${s})`;
    el.style.opacity = String(opacity);
  };

  // A new photo: reset the zoom and let it slide in from the side we swiped towards.
  useEffect(() => {
    view.current = { s: 1, x: 0, y: 0 };
    const from = enterFrom.current;
    enterFrom.current = 0;
    paint(from, 0, 1, false, from ? 0.3 : 1);
    if (from) requestAnimationFrame(() => requestAnimationFrame(() => paint(0, 0, 1, true)));
  }, [id]);

  useEffect(() => {
    const el = area.current;
    if (!el) return undefined;
    let g = null;
    let lastTap = 0;
    const gap = (t) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    const limit = (v) => {
      const mx = (el.clientWidth * (v.s - 1)) / 2;
      const my = (el.clientHeight * (v.s - 1)) / 2;
      return { s: v.s, x: clamp(v.x, -mx, mx), y: clamp(v.y, -my, my) };
    };
    const commit = (v) => { view.current = limit(v); paint(view.current.x, view.current.y, view.current.s, true); };

    const onStart = (e) => {
      if (e.target.closest('button, video')) { g = null; return; }
      const t = e.touches;
      const v = view.current;
      if (t.length === 2) g = { type: 'pinch', d: gap(t), s: v.s, x: v.x, y: v.y };
      else g = { type: 'one', x0: t[0].clientX, y0: t[0].clientY, x: v.x, y: v.y, dx: 0, dy: 0, axis: null };
    };
    const onMove = (e) => {
      if (!g) return;
      e.preventDefault();
      const t = e.touches;
      if (g.type === 'pinch' && t.length === 2) {
        const s = clamp((g.s * gap(t)) / g.d, 1, 4);
        view.current = limit({ s, x: (g.x * s) / g.s, y: (g.y * s) / g.s });
        paint(view.current.x, view.current.y, s, false);
        return;
      }
      if (g.type !== 'one') return;
      g.dx = t[0].clientX - g.x0;
      g.dy = t[0].clientY - g.y0;
      if (view.current.s > 1) {
        view.current = limit({ s: view.current.s, x: g.x + g.dx, y: g.y + g.dy });
        paint(view.current.x, view.current.y, view.current.s, false);
        return;
      }
      if (!g.axis && Math.hypot(g.dx, g.dy) > 8) g.axis = Math.abs(g.dx) > Math.abs(g.dy) ? 'x' : 'y';
      if (g.axis === 'x') paint(g.dx, 0, 1, false);
      if (g.axis === 'y' && g.dy > 0) paint(0, g.dy, 1 - Math.min(g.dy / 900, 0.25), false, 1 - Math.min(g.dy / 400, 0.6));
    };
    const onEnd = (e) => {
      if (!g) return;
      if (e.touches.length) { if (g.type === 'pinch') g = { type: 'done' }; return; }
      const done = g;
      g = null;
      if (done.type !== 'one') { if (view.current.s < 1.1) commit({ s: 1, x: 0, y: 0 }); return; }
      const moved = Math.hypot(done.dx, done.dy);
      if (moved < 8) {
        const now = Date.now();
        if (now - lastTap < 300) {
          buzz();
          if (view.current.s > 1) commit({ s: 1, x: 0, y: 0 });
          else {
            const r = el.getBoundingClientRect();
            commit({ s: 2.5, x: -(done.x0 - r.left - r.width / 2) * 1.5, y: -(done.y0 - r.top - r.height / 2) * 1.5 });
          }
          lastTap = 0;
        } else lastTap = now;
        return;
      }
      if (view.current.s > 1) return;
      if (done.axis === 'x' && Math.abs(done.dx) > 60) {
        buzz();
        enterFrom.current = done.dx < 0 ? 90 : -90;
        (done.dx < 0 ? actions.current.onNext : actions.current.onPrev)();
      } else if (done.axis === 'y' && done.dy > 110) {
        buzz();
        actions.current.onClose();
      } else paint(0, 0, 1, true);
    };

    el.addEventListener('touchstart', onStart, { passive: true });
    el.addEventListener('touchmove', onMove, { passive: false });
    el.addEventListener('touchend', onEnd, { passive: true });
    el.addEventListener('touchcancel', onEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onStart);
      el.removeEventListener('touchmove', onMove);
      el.removeEventListener('touchend', onEnd);
      el.removeEventListener('touchcancel', onEnd);
    };
  }, []);

  return { area, layer };
}
