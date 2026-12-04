import { useEffect, useRef, useState } from 'react';

const INTERACTIVE = 'a, button, [role="button"], select, label, summary, input[type="checkbox"], input[type="radio"], input[type="range"]';
const TEXT_FIELD = 'input:not([type="checkbox"]):not([type="radio"]):not([type="range"]), textarea';
const EMBER_COLORS = ['#fff2a8', '#ffd36b', '#ffb02e', '#ff7a1f', '#ff5a1f'];
const MAX_PARTICLES = 260;

// What a click will do, shown in the little tag next to the lamp.
const labelFor = (el) => {
  // data-cursor="" means: show no label on this element
  if (el.dataset && el.dataset.cursor !== undefined) return el.dataset.cursor;
  const aria = el.getAttribute('aria-label');
  if (aria && aria.length <= 14) return aria;
  const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
  if (text && text.length <= 14) return text;
  return 'Click';
};

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const pick = (arr) => arr[(Math.random() * arr.length) | 0];

/**
 * Diya (clay oil lamp) cursor with a living flame.
 *  moving   -> lamp leans into the motion, flame streams back & stretches, embers trail behind
 *  still    -> flame settles
 *  idle     -> flame turns calm, glow breathes, smoke wisps curl up, now and then a spark crackles
 *  sleepy   -> after a long pause the flame dims low and the smoke thickens
 *  click    -> ripple rings + burst of sparks (bigger over clickable things), lamp squishes
 *  hover    -> lamp grows, glow brightens, little sparkles orbit
 *  scroll   -> flame flutters hard, lamp sways with the scroll, embers get blown along
 * Touch devices (no fine pointer) render nothing.
 */
export default function DiyaCursor() {
  const [enabled, setEnabled] = useState(false);
  const [state, setState] = useState({ hover: false, down: false, hidden: true, label: '' });

  const rootRef = useRef(null);
  const tiltRef = useRef(null);
  const svgRef = useRef(null);
  const canvasRef = useRef(null);
  const flags = useRef({ hover: false, hidden: true });

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)');
    const update = () => setEnabled(mq.matches);
    update();
    mq.addEventListener?.('change', update);
    return () => mq.removeEventListener?.('change', update);
  }, []);

  useEffect(() => {
    if (!enabled) return undefined;
    document.documentElement.classList.add('diya-cursor');

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const target = { x: -100, y: -100 };
    const cur = { x: -100, y: -100 };
    const vel = { x: 0, y: 0 };
    let first = true;
    let lastMove = performance.now();
    let lastT = performance.now();
    let lastScroll = window.scrollY;
    let scrollVel = 0;
    let rot = 0;
    let mode = '';
    let smokeAt = 0;
    let crackleAt = 0;
    let sparkleAt = 0;
    let dirty = false;
    const parts = [];
    let raf;

    const add = (p) => { if (parts.length < MAX_PARTICLES) parts.push({ ...p, max: p.life }); };
    const flameXY = () => ({ x: cur.x, y: cur.y - 9 });

    const burst = (big) => {
      if (reduced) return;
      const { x, y } = flameXY();
      add({ type: 'ring', x: cur.x, y: cur.y, r0: 6, r1: big ? 64 : 44, life: big ? 38 : 30 });
      if (big) add({ type: 'ring', x: cur.x, y: cur.y, r0: 4, r1: 36, life: 26 });
      const n = big ? 24 : 14;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rand(-0.2, 0.2);
        const s = rand(1.6, big ? 5.2 : 3.8);
        add({ type: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, drag: 0.93, g: 0.02, size: rand(1.4, 3), color: pick(EMBER_COLORS), life: rand(24, 46) });
      }
    };

    const loop = (t) => {
      const dt = clamp((t - lastT) / 16.667, 0.2, 3);
      lastT = t;

      // follow with a little lag
      const px = cur.x;
      const py = cur.y;
      const k = 1 - Math.pow(1 - 0.38, dt);
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      vel.x += ((cur.x - px) / dt - vel.x) * 0.25;
      vel.y += ((cur.y - py) / dt - vel.y) * 0.25;
      const speed = Math.hypot(vel.x, vel.y);

      // scrolling (works for wheel, keyboard, smooth scroll, scrollbar drag)
      const sy = window.scrollY;
      scrollVel = scrollVel * 0.9 + (sy - lastScroll) * 0.1;
      lastScroll = sy;
      const scrolling = Math.abs(scrollVel) > 1.5;

      // mode
      const idleMs = t - lastMove;
      const next = scrolling ? 'scroll' : speed > 1 ? 'move' : idleMs > 8000 ? 'sleepy' : idleMs > 1500 ? 'idle' : 'still';
      if (next !== mode) { mode = next; if (rootRef.current) rootRef.current.dataset.mode = mode; }

      // lamp lean + flame stream
      if (!reduced) {
        const rotT = clamp(vel.x * 1.1 + scrollVel * 0.35, -22, 22);
        rot += (rotT - rot) * 0.18;
        if (tiltRef.current) tiltRef.current.style.transform = `rotate(${rot.toFixed(2)}deg)`;
        if (svgRef.current) {
          const fk = clamp(-vel.x * 1.6, -32, 32);
          const fy = 1 + clamp(speed / 45, 0, 0.35) + (scrolling ? 0.18 : 0);
          const fx = 1 - clamp(speed / 140, 0, 0.18);
          svgRef.current.style.setProperty('--fk', `${fk.toFixed(1)}deg`);
          svgRef.current.style.setProperty('--fy', fy.toFixed(3));
          svgRef.current.style.setProperty('--fx', fx.toFixed(3));
        }
      }

      const visible = !flags.current.hidden && !reduced;
      const { x: fx0, y: fy0 } = flameXY();

      if (visible) {
        // moving: trail of embers behind the flame
        if (speed > 1.5) {
          const n = Math.min(3, Math.ceil(speed / 7));
          for (let i = 0; i < n; i++) {
            add({
              type: 'ember', x: fx0 + rand(-5, 5), y: fy0 + rand(-3, 6),
              vx: -vel.x * 0.12 + rand(-0.4, 0.4), vy: -vel.y * 0.12 - rand(0.2, 0.9),
              drag: 0.95, g: -0.012, size: rand(1.2, 2.8), color: pick(EMBER_COLORS), life: rand(28, 58), wob: rand(0.05, 0.14), ph: rand(0, 6.28),
            });
          }
        }
        // scrolling: sparks get blown along
        if (scrolling) {
          const dir = scrollVel > 0 ? -1 : 1;
          for (let i = 0; i < 2; i++) {
            add({
              type: 'ember', x: fx0 + rand(-7, 7), y: fy0 + rand(-4, 8),
              vx: rand(-0.6, 0.6), vy: dir * rand(1.2, 2.8) * clamp(Math.abs(scrollVel) / 8, 0.8, 2.2),
              drag: 0.97, g: 0, size: rand(1.3, 3), color: pick(EMBER_COLORS), life: rand(30, 60), wob: rand(0.08, 0.2), ph: rand(0, 6.28),
            });
          }
        }
        // idle / sleepy: smoke wisps + occasional crackle
        if (!scrolling && speed < 1 && idleMs > 1500) {
          const sleepy = idleMs > 8000;
          if (t > smokeAt) {
            smokeAt = t + (sleepy ? 170 : 320);
            add({ type: 'smoke', x: fx0 + rand(-1.5, 1.5), y: fy0 - 8, vx: rand(-0.12, 0.12), vy: -rand(0.3, 0.55), drag: 0.995, size: rand(3, 5), grow: rand(10, sleepy ? 22 : 15), wob: rand(0.03, 0.06), ph: rand(0, 6.28), life: rand(80, 130) });
          }
          if (t > crackleAt) {
            crackleAt = t + rand(900, 2200);
            for (let i = 0; i < 3; i++) add({ type: 'spark', x: fx0, y: fy0 - 4, vx: rand(-1.2, 1.2), vy: -rand(0.8, 2), drag: 0.94, g: 0.02, size: rand(1, 2), color: pick(EMBER_COLORS), life: rand(20, 36) });
          }
        }
        // hovering something clickable: little sparkles orbit the lamp
        if (flags.current.hover && t > sparkleAt) {
          sparkleAt = t + 90;
          const a = rand(0, Math.PI * 2);
          add({ type: 'spark', x: cur.x + Math.cos(a) * 22, y: cur.y + Math.sin(a) * 22 - 4, vx: Math.cos(a) * 0.3, vy: Math.sin(a) * 0.3 - 0.3, drag: 0.96, g: 0, size: rand(1, 2.2), color: '#fff2a8', life: rand(18, 30) });
        }
      }

      // draw
      if (parts.length || dirty) {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        dirty = parts.length > 0;
        for (let i = parts.length - 1; i >= 0; i--) {
          const p = parts[i];
          p.life -= dt;
          if (p.life <= 0) { parts.splice(i, 1); continue; }
          const a = p.life / p.max;
          if (p.type === 'ring') {
            const e = 1 - a;
            const r = p.r0 + (p.r1 - p.r0) * (1 - Math.pow(1 - e, 3));
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineWidth = 0.6 + 2.4 * a;
            ctx.strokeStyle = `rgba(255,170,60,${(a * 0.85).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.stroke();
            continue;
          }
          p.vx *= Math.pow(p.drag, dt);
          p.vy *= Math.pow(p.drag, dt);
          p.vy += (p.g || 0) * dt;
          if (p.wob) { p.ph += 0.12 * dt; p.x += Math.sin(p.ph) * p.wob * 6 * dt; }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.type === 'smoke') {
            ctx.globalCompositeOperation = 'source-over';
            const r = p.size + p.grow * (1 - a);
            ctx.fillStyle = `rgba(110,90,80,${(a * 0.2).toFixed(3)})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.globalCompositeOperation = 'lighter';
            const r = p.size * (0.4 + 0.6 * a);
            ctx.globalAlpha = a * 0.35;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.arc(p.x, p.y, r * 2.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = Math.min(1, a * 1.6);
            ctx.beginPath();
            ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
        ctx.globalCompositeOperation = 'source-over';
      }

      if (rootRef.current) rootRef.current.style.transform = `translate3d(${cur.x}px, ${cur.y}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);

    const onMove = (e) => {
      target.x = e.clientX;
      target.y = e.clientY;
      lastMove = performance.now();
      if (first) { cur.x = target.x; cur.y = target.y; first = false; }
    };
    const evaluate = (el) => {
      const hidden = !!el?.closest(TEXT_FIELD);
      const hit = hidden ? null : el?.closest(INTERACTIVE) ?? null;
      const disabled = !!hit && (hit.matches(':disabled') || hit.getAttribute('aria-disabled') === 'true');
      const hover = !!hit && !disabled;
      const label = hover ? labelFor(hit) : '';
      flags.current = { hover, hidden };
      if (rootRef.current) rootRef.current.dataset.hover = String(hover);
      setState((s) => (s.hover === hover && s.hidden === hidden && s.label === label ? s : { ...s, hover, hidden, label }));
    };
    const onOver = (e) => evaluate(e.target instanceof Element ? e.target : null);
    const onDown = () => {
      lastMove = performance.now();
      setState((s) => ({ ...s, down: true }));
      if (!flags.current.hidden) burst(flags.current.hover);
    };
    const onUp = () => {
      setState((s) => ({ ...s, down: false }));
      // the thing under the cursor may have changed (e.g. a photo just enlarged)
      setTimeout(() => evaluate(document.elementFromPoint(target.x, target.y)), 60);
      if (!flags.current.hidden && !reduced) add({ type: 'ring', x: cur.x, y: cur.y, r0: 4, r1: 24, life: 18 });
    };
    const onLeave = () => { flags.current.hidden = true; setState((s) => ({ ...s, hidden: true })); };
    const onEnter = () => { flags.current.hidden = false; setState((s) => ({ ...s, hidden: false })); };

    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('mouseover', onOver, { passive: true });
    window.addEventListener('mousedown', onDown);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('resize', resize);
    document.documentElement.addEventListener('mouseleave', onLeave);
    document.documentElement.addEventListener('mouseenter', onEnter);
    return () => {
      cancelAnimationFrame(raf);
      document.documentElement.classList.remove('diya-cursor');
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseover', onOver);
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('resize', resize);
      document.documentElement.removeEventListener('mouseleave', onLeave);
      document.documentElement.removeEventListener('mouseenter', onEnter);
    };
  }, [enabled]);

  if (!enabled) return null;

  const scale = state.down ? 0.82 : state.hover ? 1.35 : 1;
  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none fixed inset-0 z-[9998]" style={{ width: '100vw', height: '100vh' }} />
      <div ref={rootRef} data-mode="still" data-hover="false" aria-hidden="true" className="diya-root pointer-events-none fixed left-0 top-0 z-[9999]" style={{ willChange: 'transform' }}>
        <div style={{ transform: `translate(-18px, -12px) scale(${scale}${state.down ? ', ' + 0.9 : ''})`, transformOrigin: '18px 12px', opacity: state.hidden ? 0 : 1, transition: 'transform .18s cubic-bezier(.34,1.56,.64,1), opacity .15s' }}>
          <span className="diya-ping" />
          <span className="diya-ping diya-ping-late" />
          <div ref={tiltRef} style={{ transformOrigin: '18px 12px' }}>
            <span
              className="diya-glow absolute rounded-full"
              style={{
                left: -14, top: -16, width: 64, height: 64,
                background: 'radial-gradient(circle, rgba(255,170,60,.55) 0%, rgba(255,122,31,.22) 40%, transparent 70%)',
                opacity: state.hover ? 1 : 0.7,
              }}
            />
            <svg ref={svgRef} width="36" height="37" viewBox="0 0 36 37" className="relative block overflow-visible" style={{ filter: 'drop-shadow(0 2px 2px rgba(26,31,34,.45))' }}>
              <defs>
                <linearGradient id="diyaFlame" x1="0" y1="1" x2="0" y2="0">
                  <stop offset="0" stopColor="#ff7a1f" />
                  <stop offset="0.6" stopColor="#ffb02e" />
                  <stop offset="1" stopColor="#fff2a8" />
                </linearGradient>
                <linearGradient id="diyaBowl" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#f08a3c" />
                  <stop offset="1" stopColor="#b3471a" />
                </linearGradient>
              </defs>
              <g style={{ transformBox: 'fill-box', transformOrigin: '50% 100%', transform: 'skewX(var(--fk, 0deg)) scale(var(--fx, 1), var(--fy, 1))' }}>
                <g className="diya-flame">
                  <path d="M18 1.5C22 8 25.5 12 22.3 17.5 21.3 19.2 19.8 20.2 18 20.2c-1.8 0-3.3-1-4.3-2.7C10.5 12 14 8 18 1.5z" fill="url(#diyaFlame)" />
                  <path d="M18 9c2 3 3.2 5 1.8 7.4-.5.8-1.1 1.2-1.8 1.2s-1.3-.4-1.8-1.2C14.8 14 16 12 18 9z" fill="#fffbe0" opacity=".9" />
                </g>
              </g>
              <rect x="17" y="18.5" width="2" height="4.5" rx="1" fill="#3b2314" />
              <path d="M3.5 22.5h29c0 7.5-6.2 12.5-14.5 12.5S3.5 30 3.5 22.5z" fill="url(#diyaBowl)" stroke="#1a1f22" strokeWidth="1.6" strokeLinejoin="round" />
              <ellipse cx="18" cy="22.5" rx="14.5" ry="3.2" fill="#ffc861" stroke="#1a1f22" strokeWidth="1.6" />
              <ellipse cx="18" cy="22.8" rx="9" ry="1.5" fill="#ff9a2e" opacity=".8" />
              <circle cx="11" cy="28.5" r="1" fill="#ffe08a" />
              <circle cx="18" cy="31" r="1" fill="#ffe08a" />
              <circle cx="25" cy="28.5" r="1" fill="#ffe08a" />
            </svg>
          </div>
        </div>
        {state.label && (
          <span key={state.label} className="diya-label" style={{ opacity: state.hidden || state.down ? 0 : 1 }}>{state.label}</span>
        )}
      </div>
    </>
  );
}
