/** Wavy section edge. `fill` is the colour of the section the wave belongs to. */
export function Wave({ fill = '#1a1f22', flip = false, className = '' }) {
  return (
    <svg viewBox="0 0 1440 140" preserveAspectRatio="none" aria-hidden="true" className={`block w-full ${className}`} style={flip ? { transform: 'scaleY(-1)' } : undefined}>
      <path fill={fill} d="M0,70 C120,20 260,10 420,60 C560,105 640,120 780,70 C900,28 1010,10 1140,45 C1260,78 1350,70 1440,40 L1440,140 L0,140 Z" />
    </svg>
  );
}

/** Playful splash (caramel / orange) used as decoration in corners. */
export function Splash({ className = '', flip = false }) {
  return (
    <svg viewBox="0 0 160 160" aria-hidden="true" className={`pointer-events-none ${className}`} style={flip ? { transform: 'scaleX(-1)' } : undefined}>
      <path d="M8 96 C-2 62 34 30 66 44 C92 56 88 90 66 104 C46 116 18 124 8 96Z" fill="#ff7a1f" />
      <path d="M60 36 C70 12 100 6 118 22 C104 26 96 36 90 52Z" fill="#d98a2b" />
      <circle cx="120" cy="64" r="9" fill="#ff7a1f" />
      <circle cx="138" cy="92" r="5" fill="#d98a2b" />
      <circle cx="104" cy="112" r="6" fill="#8a3b12" />
      <circle cx="28" cy="132" r="7" fill="#ff7a1f" />
      <circle cx="50" cy="146" r="4" fill="#d98a2b" />
      <circle cx="140" cy="30" r="4" fill="#8a3b12" />
    </svg>
  );
}
