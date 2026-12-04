// Procedurally generated placeholder "photographs" (SVG data URIs) so the demo
// gallery works offline. The sky and light follow the hour the photo was
// "taken", so the time filters are easy to see. No text or names on any image.

function rng(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const enc = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

// [top, bottom, glow] by time of day
function skyFor(hour) {
  if (hour < 8) return ['#3b2a4d', '#ff9a5a', '#ffd9a0'];
  if (hour < 12) return ['#5aa6d6', '#fde7b8', '#fff6d5'];
  if (hour < 16) return ['#3f8fd0', '#cfe8f5', '#ffffff'];
  if (hour < 19) return ['#7a2d4f', '#ff8a3d', '#ffd27a'];
  return ['#0f1428', '#3a1f45', '#ffb35c'];
}

function person(x, base, s, skin, cloth) {
  const h = 150 * s;
  return `<g>
    <path d="M${x - 36 * s} ${base} C${x - 34 * s} ${base - h * 0.5},${x - 22 * s} ${base - h * 0.78},${x} ${base - h * 0.8} C${x + 22 * s} ${base - h * 0.78},${x + 34 * s} ${base - h * 0.5},${x + 36 * s} ${base}Z" fill="${cloth}"/>
    <rect x="${x - 6 * s}" y="${base - h * 0.84}" width="${12 * s}" height="${h * 0.08}" fill="${skin}"/>
    <ellipse cx="${x}" cy="${base - h * 0.93}" rx="${15 * s}" ry="${18 * s}" fill="${skin}"/>
    <path d="M${x - 16 * s} ${base - h * 0.95} Q${x} ${base - h * 1.1} ${x + 16 * s} ${base - h * 0.95} Q${x} ${base - h * 1.0} ${x - 16 * s} ${base - h * 0.95}Z" fill="#1e0d08"/>
  </g>`;
}

const SKINS = ['#e0ac84', '#c98c62', '#f0c8a0', '#a8714a'];
const CLOTHS = ['#b3162c', '#e8a317', '#1f6f5c', '#f3e3c3', '#d9561f', '#6b2b8a', '#f2f2ee'];

export function mockPhoto({ seed, w = 800, h = 1000, hour = 12 }) {
  const r = rng(seed * 7919 + 13);
  const [top, bot, glow] = skyFor(hour);
  const scene = Math.floor(r() * 4); // 0 people, 1 havan, 2 decor, 3 group
  const horizon = h * (0.55 + r() * 0.12);
  let body = '';

  let bokeh = '';
  for (let i = 0; i < 16; i++) bokeh += `<circle cx="${(r() * w).toFixed(0)}" cy="${(r() * h * 0.6).toFixed(0)}" r="${(8 + r() * 46).toFixed(0)}" fill="${glow}" opacity="${(0.06 + r() * 0.2).toFixed(2)}"/>`;

  let garland = '';
  const swags = 3 + Math.floor(r() * 2);
  for (let i = 0; i < swags; i++) {
    for (let t = 0; t <= 1; t += 0.07) {
      const x = (i + t) * (w / swags);
      const y = 8 + Math.sin(t * Math.PI) * (w / swags) * 0.16;
      garland += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(w * 0.014).toFixed(1)}" fill="${Math.round(t * 14) % 2 ? '#ff9a1f' : '#ffc928'}"/>`;
    }
  }

  const s0 = (w / 800) * (1.2 + r() * 0.5);
  if (scene === 0) {
    const n = 1 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) body += person((w / (n + 1)) * (i + 1) + (r() - 0.5) * 30, h - 10, s0 * (1 + r() * 0.3), SKINS[Math.floor(r() * 4)], CLOTHS[Math.floor(r() * 7)]);
  } else if (scene === 1) {
    const cx = w / 2;
    body += `<ellipse cx="${cx}" cy="${h * 0.7}" rx="${w * 0.34}" ry="${h * 0.12}" fill="#ffb35c" opacity=".3"/>
      <path d="M${cx - 40} ${h * 0.78} L${cx - 14} ${h * 0.55} Q${cx} ${h * 0.4} ${cx + 14} ${h * 0.55} L${cx + 40} ${h * 0.78}Z" fill="#ff7a1f"/>
      <path d="M${cx - 20} ${h * 0.78} L${cx} ${h * 0.5} L${cx + 20} ${h * 0.78}Z" fill="#ffd27a"/>
      <rect x="${cx - w * 0.22}" y="${h * 0.78}" width="${w * 0.44}" height="${h * 0.05}" fill="#6b3a1a"/>`;
    body += person(w * 0.2, h - 8, s0, SKINS[1], CLOTHS[1]) + person(w * 0.8, h - 8, s0 * 1.05, SKINS[0], CLOTHS[3]);
  } else if (scene === 2) {
    for (let i = 0; i < 7; i++) {
      const x = (i + 0.5) * (w / 7);
      const y = h * (0.55 + 0.1 * Math.sin(i * 1.7 + seed));
      body += `<circle cx="${x}" cy="${y}" r="${w * 0.07}" fill="#ffb35c" opacity=".25"/><path d="M${x - 14} ${y + 8} Q${x} ${y + 24} ${x + 14} ${y + 8}Z" fill="#8a3b12"/><path d="M${x} ${y + 8} Q${x - 6} ${y - 8} ${x} ${y - 18} Q${x + 6} ${y - 8} ${x} ${y + 8}Z" fill="#ffd27a"/>`;
    }
    body += `<rect y="${h * 0.8}" width="${w}" height="${h * 0.2}" fill="#2a1408" opacity=".85"/>`;
  } else {
    const n = 5 + Math.floor(r() * 4);
    for (let i = 0; i < n; i++) body += person(((i + 0.5) * w) / n, h - 6 + (i % 2) * -22, s0 * (0.62 + (i % 2) * 0.12), SKINS[Math.floor(r() * 4)], CLOTHS[Math.floor(r() * 7)]);
  }

  const archW = w * 0.64, ax = (w - archW) / 2;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bot}"/></linearGradient></defs>
  <rect width="${w}" height="${h}" fill="url(#g)"/>${bokeh}
  <path d="M${ax} ${horizon} V${h * 0.4} Q${ax} ${h * 0.16} ${w / 2} ${h * 0.1} Q${ax + archW} ${h * 0.16} ${ax + archW} ${h * 0.4} V${horizon}Z" fill="none" stroke="${glow}" stroke-opacity=".4" stroke-width="${w * 0.012}"/>
  <rect y="${horizon}" width="${w}" height="${h - horizon}" fill="#2a1408" opacity=".35"/>
  ${garland}${body}</svg>`;
  return enc(svg);
}
