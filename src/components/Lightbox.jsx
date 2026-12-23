import { useEffect, useState } from 'react';
import { useViewerGestures } from '../lib/useViewerGestures';
import { downloadMedia, shareMedia } from '../lib/download';
import { fmtDayShort, fmtTime, wall } from '../lib/time';
import SafeImage from './SafeImage';
import { ArrowLeft, ArrowRight, CheckIcon, CloseIcon, DownloadIcon, ShareIcon } from './Icons';

// Browsers can display these originals directly (HEIC etc. keep showing the preview).
const DISPLAYABLE = /\.(jpe?g|png|webp)$/i;

/** Full-screen viewer: swipe or use arrow keys, download the original. */
export default function Lightbox({ items, index, onClose, onIndex }) {
  const m = items[index];
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [hiRes, setHiRes] = useState(null); // id of the photo whose original has finished loading
  const [dlError, setDlError] = useState(false);
  const canShare = typeof navigator !== 'undefined' && !!navigator.share;
  const n = items.length;
  const prev = () => onIndex((index - 1 + n) % n);
  const next = () => onIndex((index + 1) % n);
  const gestures = useViewerGestures({ id: m?.id, onNext: next, onPrev: prev, onClose });

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    window.addEventListener('keydown', onKey);
    const o = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = o;
    };
  });

  // Open the ORIGINAL in the viewer: the preview shows instantly, then the full file replaces it.
  useEffect(() => {
    if (!m || m.type === 'video' || !DISPLAYABLE.test(m.filename || '') || !m.originalUrl) return undefined;
    const img = new Image();
    img.onload = () => setHiRes(m.id);
    img.src = m.originalUrl;
    return () => { img.onload = null; img.src = ''; };
  }, [m?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setSaved(false);
    setDlError(false);
    [items[(index + 1) % n], items[(index - 1 + n) % n]].forEach((x) => x && Object.assign(new Image(), { src: x.previewUrl || x.thumbUrl }));
  }, [index]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!m) return null;
  const w = wall(m.takenAt);
  const isVideo = m.type === 'video' && m.originalUrl && !m.originalUrl.startsWith('data:image');
  const dl = async () => { setBusy(true); setDlError(false); try { await downloadMedia(m); setSaved(true); } catch { setDlError(true); } setBusy(false); };
  const round = 'flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-white transition active:scale-90 hover:bg-white/20';

  return (
    <div className="fixed inset-0 z-50 flex animate-fadeIn flex-col bg-night text-white" style={{ height: '100dvh' }} role="dialog" aria-modal="true" aria-label="Photo viewer">
      <div className="flex items-center gap-3 px-3 pb-2 pt-[calc(0.75rem+env(safe-area-inset-top))]">
        <button onClick={onClose} className={round} aria-label="Close"><CloseIcon className="h-5 w-5" /></button>
        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate text-sm font-bold">{fmtTime(m.takenAt) || 'Photo'}</p>
          <p className="truncate text-xs text-white/60">{w && `${fmtDayShort(w.date)} · `}{index + 1} of {n}</p>
        </div>
        {canShare && <button onClick={() => shareMedia(m)} className={round} aria-label="Share"><ShareIcon className="h-5 w-5" /></button>}
      </div>

      <div ref={gestures.area} className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden" style={{ touchAction: 'none' }}>
        <div ref={gestures.layer} className="flex h-full w-full items-center justify-center">
        {isVideo ? (
          <video key={m.id} src={m.originalUrl} poster={m.previewUrl} controls playsInline preload="metadata" className="max-h-full max-w-full" />
        ) : (
          <SafeImage key={m.id} src={hiRes === m.id ? m.originalUrl : m.previewUrl || m.thumbUrl} alt="" className="max-h-full max-w-full animate-swap object-contain" />
        )}
        </div>
        <button onClick={prev} className={`${round} absolute left-3 hidden sm:flex`} aria-label="Previous"><ArrowLeft /></button>
        <button onClick={next} className={`${round} absolute right-3 hidden sm:flex`} aria-label="Next"><ArrowRight /></button>
      </div>

      <p className="hidden px-4 pt-2 text-center text-[11px] text-white/50 [@media(pointer:coarse)]:block">Swipe for more · Double-tap or pinch to zoom · Pull down to close</p>

      <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        <button onClick={dl} disabled={busy} className="btn-primary mx-auto w-full max-w-sm">
          {saved ? <CheckIcon className="h-4 w-4" /> : <DownloadIcon className="h-4 w-4" />}
          {busy ? 'Saving…' : saved ? 'Saved' : 'Download original'}
        </button>
        {dlError && <p className="mt-2 text-center text-xs text-red-300">The download failed. Please try again.</p>}
      </div>
    </div>
  );
}
