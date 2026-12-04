import { useEffect, useMemo, useState } from 'react';

/**
 * In-page overlay that "pops" out of the thing you clicked (bubble / bounce),
 * like Pinterest. No route change. `origin` is the clicked element's DOMRect.
 * children is a function: ({ close }) => JSX
 */
export default function PopModal({ origin, onClose, widthClass = 'max-w-5xl', children }) {
  const [closing, setClosing] = useState(false);

  const vars = useMemo(() => {
    const cx = origin ? origin.left + origin.width / 2 : window.innerWidth / 2;
    const cy = origin ? origin.top + origin.height / 2 : window.innerHeight / 2;
    return { '--dx': `${Math.round(cx - window.innerWidth / 2)}px`, '--dy': `${Math.round(cy - window.innerHeight / 2)}px` };
  }, [origin]);

  const close = () => {
    if (closing) return;
    setClosing(true);
    setTimeout(onClose, 190);
  };

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  });

  return (
    <div
      className={`fixed inset-0 z-50 overflow-y-auto bg-ink-900/60 backdrop-blur-sm ${closing ? 'animate-fadeOut' : 'animate-fadeIn'}`}
      role="dialog"
      aria-modal="true"
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className={`mx-auto min-h-full ${widthClass} sm:py-6`} onClick={(e) => e.target === e.currentTarget && close()}>
        <div style={vars} className={closing ? 'animate-popOut' : 'animate-pop'}>
          {children({ close })}
        </div>
      </div>
    </div>
  );
}
