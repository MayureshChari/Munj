import { useEffect, useRef } from 'react';

const COLORS = ['#fff2a8', '#ffd36b', '#ffb02e', '#ff7a1f', '#ff5a1f'];
const rand = (a, b) => a + Math.random() * (b - a);

/**
 * The diya cursor's effects for phones:
 *   swipe / scroll -> a little lamp floats above the finger and leaves a glowing trail of embers
 *   tap            -> ripple and a burst of sparks
 *   long swipe     -> trail keeps flowing for as long as the finger moves
 * It only listens (passive), so scrolling, taps and pinching behave as before.
 */
export default function TouchDiya() {
  const canvasRef = useRef(null);
  const lampRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const canvas = canvasRef.current;
    const lamp = lampRef.current;
    const ctx = canvas.getContext('2d');
    const parts = [];
    const trail = [];
    let raf = 0;
    let start = null;
    let last = null;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const loop = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      const now = performance.now();
      while (trail.length && now - trail[0].t > 260) trail.shift();
      ctx.lineCap = 'round';
      for (let i = 1; i < trail.length; i++) {
        const k = 1 - (now - trail[i].t) / 260;
        ctx.strokeStyle = `rgba(255,140,40,${(k * 0.7).toFixed(3)})`;
        ctx.lineWidth = 1 + 9 * k;
        ctx.beginPath();
        ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
        ctx.lineTo(trail[i].x, trail[i].y);
        ctx.stroke();
      }
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= 1;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        const a = p.life / p.max;
        ctx.globalAlpha = a;
        if (p.ring) {
          ctx.strokeStyle = '#ff9a2e';
          ctx.lineWidth = 3 * a;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8 + 44 * (1 - a), 0, Math.PI * 2);
          ctx.stroke();
        } else {
          p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy = p.vy * 0.94 - 0.03;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.4 + a), 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 1;
      }
      raf = parts.length || trail.length ? requestAnimationFrame(loop) : 0;
    };
    const run = () => { if (!raf) raf = requestAnimationFrame(loop); };
    const add = (p) => { if (parts.length < 160) parts.push({ ...p, max: p.life }); };
    const spark = (x, y, speed) => {
      const a = rand(0, Math.PI * 2);
      add({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, size: rand(1, 2.4), color: COLORS[(Math.random() * COLORS.length) | 0], life: rand(22, 44) });
    };
    const moveLamp = (x, y, lean = 0) => {
      // sits above the fingertip so the thumb does not hide it
      lamp.style.transform = `translate3d(${x - 18}px, ${y - 72}px, 0) rotate(${Math.max(-25, Math.min(25, lean))}deg)`;
    };
    const hide = () => { lamp.style.opacity = '0'; };

    const onStart = (e) => {
      if (e.touches.length !== 1) { start = null; hide(); return; }
      const { clientX: x, clientY: y } = e.touches[0];
      start = last = { x, y, moved: false };
      trail.length = 0;
    };
    const onMove = (e) => {
      if (!start || e.touches.length !== 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (!start.moved && Math.hypot(x - start.x, y - start.y) < 12) return;
      start.moved = true;
      trail.push({ x, y, t: performance.now() });
      spark(x, y, rand(0.4, 1.6));
      spark(x, y, rand(0.4, 1.6));
      moveLamp(x, y, (x - last.x) * 1.5);
      lamp.style.opacity = '1';
      last = { x, y };
      run();
    };
    const onEnd = () => {
      if (start && !start.moved) {
        add({ ring: true, x: start.x, y: start.y, life: 28 });
        for (let i = 0; i < 16; i++) spark(start.x, start.y, rand(2, 4.5));
        run();
      }
      start = null;
      hide();
    };

    const opts = { passive: true, capture: true };
    window.addEventListener('touchstart', onStart, opts);
    window.addEventListener('touchmove', onMove, opts);
    window.addEventListener('touchend', onEnd, opts);
    window.addEventListener('touchcancel', onEnd, opts);
    window.addEventListener('resize', resize);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('touchstart', onStart, opts);
      window.removeEventListener('touchmove', onMove, opts);
      window.removeEventListener('touchend', onEnd, opts);
      window.removeEventListener('touchcancel', onEnd, opts);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div aria-hidden="true">
      <canvas ref={canvasRef} className="pointer-events-none fixed inset-0 z-[9998] h-full w-full" />
      <div ref={lampRef} className="pointer-events-none fixed left-0 top-0 z-[9999] opacity-0 transition-opacity duration-200">
        <svg width="36" height="37" viewBox="0 0 36 37" className="block overflow-visible">
          <path className="diya-flame" d="M18 1.5C22 8 25.5 12 22.3 17.5 21.3 19.2 19.8 20.2 18 20.2c-1.8 0-3.3-1-4.3-2.7C10.5 12 14 8 18 1.5z" fill="#ffb02e" />
          <path d="M3.5 22.5h29c0 7.5-6.2 12.5-14.5 12.5S3.5 30 3.5 22.5z" fill="#d9601f" stroke="#1a1f22" strokeWidth="1.6" />
          <ellipse cx="18" cy="22.5" rx="14.5" ry="3.2" fill="#ffc861" stroke="#1a1f22" strokeWidth="1.6" />
        </svg>
      </div>
    </div>
  );
}
