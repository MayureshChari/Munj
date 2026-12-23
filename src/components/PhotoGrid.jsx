import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtDayShort, fmtHour, fmtTime, groupByHour } from '../lib/time';
import { downloadMedia } from '../lib/download';
import { CheckIcon, CloseIcon, DownloadIcon, PlayIcon } from './Icons';
import SafeImage from './SafeImage';

const COLORS = ['bg-sun', 'bg-bubble', 'bg-peach-400', 'bg-bubble', 'bg-sun'];

/**
 * Every photo is a bordered, coloured card (same look as the original cards),
 * grouped under an hour heading. `zoom` comes from useGridZoom (pinch / Ctrl+scroll / − +).
 */
export default function PhotoGrid({ photos, zoom, onOpen, selecting = false, selected, onToggle, dark = false }) {
  const groups = useMemo(() => groupByHour(photos), [photos]);
  const indexOf = useMemo(() => new Map(photos.map((p, i) => [p.id, i])), [photos]);
  const tiny = zoom.cols >= 5;
  const shadow = dark ? 'shadow-[3px_3px_0_#ff7a1f]' : 'shadow-[3px_3px_0_#1a1f22]';
  const gap = tiny ? 10 : 16;

  // Click a photo -> it grows in place (spans several columns/rows) and the rest reflow around it.
  const [expandedId, setExpandedId] = useState(null);
  const expandedRef = useRef(null);
  // cursor-follow tilt + glare position (CSS reads these variables)
  const onMove = (e) => {
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--ry', `${((x - 0.5) * 16).toFixed(2)}deg`);
    el.style.setProperty('--rx', `${((0.5 - y) * 16).toFixed(2)}deg`);
    el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
    el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
  };
  // Touch version of the hover effect: the card leans towards the finger and lights up.
  const press = (e) => {
    if (e.touches.length !== 1) return;
    const { clientX, clientY } = e.touches[0];
    onMove({ currentTarget: e.currentTarget, clientX, clientY });
    e.currentTarget.classList.add('is-pressed');
  };
  const release = (e) => e.currentTarget.classList.remove('is-pressed');
  const span = Math.min(zoom.cols, zoom.cols >= 4 ? 3 : 2);

  useEffect(() => { setExpandedId(null); }, [photos]);
  useEffect(() => {
    if (expandedId == null) return undefined;
    const onKey = (e) => e.key === 'Escape' && setExpandedId(null);
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => expandedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
    return () => { window.removeEventListener('keydown', onKey); clearTimeout(t); };
  }, [expandedId]);

  return (
    <div ref={zoom.ref} style={{ touchAction: 'pan-y' }}>
      {groups.map((g) => (
        <section key={g.key} className="mb-7">
          <h3 className={`mb-3 flex items-baseline gap-2 px-0.5 text-sm font-bold ${dark ? 'text-cream-50' : 'text-night'}`}>
            {g.hour != null ? fmtHour(g.hour) : 'Time unknown'}
            {g.date && <span className={`text-xs font-medium ${dark ? 'text-cream-200/60' : 'text-ink-500'}`}>{fmtDayShort(g.date)}</span>}
            <span className={`ml-auto text-xs font-medium ${dark ? 'text-cream-200/50' : 'text-ink-400'}`}>{g.items.length}</span>
          </h3>
          <div className="photo-grid grid pr-1" style={{ gridTemplateColumns: `repeat(${zoom.cols}, minmax(0, 1fr))`, gap, gridAutoFlow: 'dense' }}>
            {g.items.map((m) => {
              const i = indexOf.get(m.id);
              const isSel = selected?.has(m.id);
              const isBig = !selecting && expandedId === m.id;
              const activate = () => (selecting ? onToggle(m.id) : setExpandedId(isBig ? null : m.id));
              return (
                <div
                  key={m.id}
                  ref={isBig ? expandedRef : null}
                  role="button"
                  tabIndex={0}
                  onClick={activate}
                  onMouseMove={isBig ? undefined : onMove}
                  onTouchStart={isBig ? undefined : press}
                  onTouchMove={release}
                  onTouchEnd={release}
                  onTouchCancel={release}
                  data-dark={dark ? 'true' : 'false'}
                  data-cursor=""
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); } }}
                  aria-label={selecting ? 'Select photo' : isBig ? 'Shrink photo' : 'Enlarge photo'}
                  aria-expanded={selecting ? undefined : isBig}
                  style={isBig ? { gridColumn: `span ${span}`, gridRow: 'span 2' } : undefined}
                  className={`group relative flex min-w-0 cursor-pointer flex-col border-2 border-night text-left ${isBig ? 'is-big transition duration-300 ease-out' : 'photo-card'} ${COLORS[i % COLORS.length]} ${tiny ? 'rounded-xl p-1' : 'rounded-3xl p-2'} ${isSel ? 'ring-4 ring-peach-500 ring-offset-2 ring-offset-transparent' : ''} ${
                    isBig
                      ? `z-10 animate-swap ${dark ? 'shadow-[6px_6px_0_#ff7a1f]' : 'shadow-[6px_6px_0_#1a1f22]'}`
                      : `${shadow} active:shadow-none`
                  }`}
                >
                  <div
                    className={`relative overflow-hidden ${isBig ? 'min-h-[14rem] flex-1 bg-night' : 'aspect-[3/4] bg-cream-50'} ${tiny ? 'rounded-lg' : 'rounded-2xl'}`}
                    style={isBig ? { aspectRatio: `${span} / 2.7` } : undefined}
                  >
                    <SafeImage
                      src={isBig ? m.previewUrl || m.thumbUrl : m.thumbUrl}
                      alt=""
                      loading="lazy"
                      decoding="async"
                      draggable="false"
                      className={`absolute inset-0 h-full w-full transition duration-500 ease-out ${isBig ? 'object-contain' : 'object-cover group-hover:scale-[1.15] group-hover:brightness-105'} ${isSel ? 'scale-90 opacity-80' : ''}`}
                    />
                    {!isBig && <span className="photo-glare" />}
                    {m.type === 'video' && !isBig && (
                      <span className="absolute bottom-1.5 left-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-night/75 text-cream-50"><PlayIcon className="ml-0.5 h-3.5 w-3.5" /></span>
                    )}
                    {selecting && (
                      <span className={`absolute left-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-full border-2 ${isSel ? 'border-night bg-peach-500 text-night' : 'border-white bg-night/30'}`}>
                        {isSel && <CheckIcon className="h-3.5 w-3.5" />}
                      </span>
                    )}
                    {isBig && (
                      <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-night/70 to-transparent p-2 pt-8">
                        <button
                          onClick={(e) => { e.stopPropagation(); onOpen(i); }}
                          className="rounded-full border-2 border-night bg-cream-50 px-3 py-1 text-xs font-extrabold uppercase text-night transition hover:bg-peach-200"
                        >
                          Full view
                        </button>
                        <span className="flex gap-1.5">
                          <button onClick={(e) => { e.stopPropagation(); downloadMedia(m); }} aria-label="Download" className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-night bg-peach-500 text-night transition hover:scale-110"><DownloadIcon className="h-4 w-4" /></button>
                          <button onClick={(e) => { e.stopPropagation(); setExpandedId(null); }} aria-label="Shrink" className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-night bg-cream-50 text-night transition hover:scale-110"><CloseIcon className="h-4 w-4" /></button>
                        </span>
                      </div>
                    )}
                  </div>
                  {!tiny && <p className="mt-2 truncate text-center text-xs font-extrabold uppercase text-night">{fmtTime(m.takenAt) || 'No time'}</p>}
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
