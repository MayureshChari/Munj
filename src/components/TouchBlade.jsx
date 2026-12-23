import { useEffect, useRef } from 'react';

const LIFE = 220; // ms a point of the blade stays alive
const rand = (a, b) => a + Math.random() * (b - a);

/**
 * Fire slash for phones, in the style of a fruit-slicing game:
 *   swipe -> a sharp blade of fire follows the finger, throwing flames and sparks
 *   tap   -> a small fire burst
 * It only listens (passive), so scrolling, taps and pinching behave as before.
 */
export default function TouchBlade() {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const parts = [];
    let blade = [];
    let raf = 0;
    let start = null;
    let prevT = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    // One soft round flame per colour, drawn once and reused (cheap on phones).
    const sprite = (inner, outer) => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, inner);
      grad.addColorStop(1, outer);
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      return c;
    };
    const flames = [
      sprite('rgba(255,246,170,1)', 'rgba(255,190,40,0)'), // young: yellow
      sprite('rgba(255,140,20,.95)', 'rgba(255,110,0,0)'), // orange
      sprite('rgba(220,40,10,.85)', 'rgba(180,20,0,0)'), // old: red
    ];

    const add = (p) => { if (parts.length < 220) parts.push({ ...p, max: p.life }); };
    const flame = (x, y, vx, vy, size) => add({ x, y, vx, vy, size, life: rand(240, 460) });
    const spark = (x, y, vx, vy) => add({ x, y, vx, vy, size: rand(1.5, 3), life: rand(220, 520), spark: true });

    /** A ribbon that is widest at the finger and ends in a point at the tail. */
    const ribbon = (pts, width, color, jitter) => {
      const left = [];
      const right = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)];
        const b = pts[Math.min(pts.length - 1, i + 1)];
        const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
        const nx = -(b.y - a.y) / len;
        const ny = (b.x - a.x) / len;
        const along = i / (pts.length - 1); // 0 = tail, 1 = finger
        const w = width * along * pts[i].k * (1 + rand(-jitter, jitter)) * 0.5;
        left.push([pts[i].x + nx * w, pts[i].y + ny * w]);
        right.push([pts[i].x - nx * w, pts[i].y - ny * w]);
      }
      const head = pts[pts.length - 1];
      const before = pts[pts.length - 2];
      const len = Math.hypot(head.x - before.x, head.y - before.y) || 1;
      const reach = width * 0.8 * head.k; // pointed tip just ahead of the finger
      ctx.beginPath();
      ctx.moveTo(left[0][0], left[0][1]);
      for (const [x, y] of left) ctx.lineTo(x, y);
      ctx.lineTo(head.x + ((head.x - before.x) / len) * reach, head.y + ((head.y - before.y) / len) * reach);
      for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    };

    const loop = (now) => {
      const dt = Math.min(48, Math.max(0, now - prevT));
      prevT = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.life -= dt;
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        const a = p.life / p.max;
        const step = dt / 16.7;
        p.x += p.vx * step;
        p.y += p.vy * step;
        p.vx *= 0.93;
        p.vy = p.vy * 0.93 + (p.spark ? 0.18 : -0.22) * step; // sparks fall, flames rise
        if (p.spark) {
          ctx.globalAlpha = a;
          ctx.strokeStyle = a > 0.5 ? '#ffd23f' : '#ff6a00';
          ctx.lineWidth = p.size * a;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 2.5, p.y - p.vy * 2.5);
          ctx.stroke();
        } else {
          const r = p.size * (0.35 + a * 0.65);
          ctx.globalAlpha = Math.min(1, a * 1.4);
          ctx.drawImage(flames[a > 0.7 ? 0 : a > 0.38 ? 1 : 2], p.x - r, p.y - r, r * 2, r * 2);
        }
      }
      ctx.globalAlpha = 1;

      blade = blade.filter((p) => now - p.t < LIFE);
      if (blade.length > 1) {
        const pts = blade.map((p) => ({ x: p.x, y: p.y, k: 1 - ((now - p.t) / LIFE) * 0.6 }));
        ctx.save();
        ctx.shadowColor = '#ff5a00';
        ctx.shadowBlur = 22;
        ribbon(pts, 30, 'rgba(225,45,5,.85)', 0.35); // ragged red edge = flicker
        ctx.restore();
        ribbon(pts, 20, '#ff8a00', 0.2);
        ribbon(pts, 12, '#ffd23f', 0.08);
        ribbon(pts, 5, '#fffdf2', 0);
      }
      raf = parts.length || blade.length ? requestAnimationFrame(loop) : 0;
    };
    const run = () => {
      if (raf) return;
      prevT = performance.now();
      raf = requestAnimationFrame(loop);
    };

    const onStart = (e) => {
      blade = [];
      if (e.touches.length !== 1) { start = null; return; } // pinching: no slash
      const { clientX: x, clientY: y } = e.touches[0];
      start = { x, y, lx: x, ly: y, moved: false };
    };
    const onMove = (e) => {
      if (!start || e.touches.length !== 1) return;
      const { clientX: x, clientY: y } = e.touches[0];
      if (!start.moved) {
        if (Math.hypot(x - start.x, y - start.y) < 10) return;
        start.moved = true;
        blade.push({ x: start.x, y: start.y, t: performance.now() });
      }
      const dx = x - start.lx;
      const dy = y - start.ly;
      const dist = Math.hypot(dx, dy);
      if (dist < 2) return;
      blade.push({ x, y, t: performance.now() });
      // faster slash = more fire
      const n = Math.min(5, 1 + Math.floor(dist / 10));
      for (let i = 0; i < n; i++) {
        const f = Math.random();
        flame(start.lx + dx * f + rand(-4, 4), start.ly + dy * f + rand(-4, 4), rand(-0.6, 0.6), rand(-1.4, 0), rand(7, 15));
      }
      if (dist > 8) spark(x, y, (dx / dist) * rand(1, 5) + rand(-3, 3), (dy / dist) * rand(1, 5) + rand(-3, 3));
      start.lx = x;
      start.ly = y;
      run();
    };
    const onEnd = () => {
      if (start && !start.moved) {
        for (let i = 0; i < 12; i++) {
          const a = rand(0, Math.PI * 2);
          flame(start.x, start.y, Math.cos(a) * rand(1, 3), Math.sin(a) * rand(1, 3), rand(7, 14));
          spark(start.x, start.y, Math.cos(a) * rand(3, 7), Math.sin(a) * rand(3, 7));
        }
        run();
      }
      start = null;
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

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9999] h-full w-full" />;
}
