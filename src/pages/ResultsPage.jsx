import { useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useMatches } from '../context/Matches';
import { downloadMedia, downloadZip } from '../lib/download';
import { useGridZoom } from '../lib/useGridZoom';
import { buildTimeline, wall } from '../lib/time';
import Lightbox from '../components/Lightbox';
import PhotoGrid from '../components/PhotoGrid';
import TimeFilter from '../components/TimeFilter';
import ZoomControl from '../components/ZoomControl';
import { ArrowLeft, CloseIcon, DownloadIcon, FaceIcon, SelectIcon } from '../components/Icons';

export default function ResultsPage() {
  const { result } = useMatches();
  const [time, setTime] = useState({ date: null, hour: null });
  const [kind, setKind] = useState('all');
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  const [open, setOpen] = useState(null);
  const [zip, setZip] = useState(null);
  const zoom = useGridZoom('frames.cards', { mobileDefault: 2, desktopDefault: 5 });

  const matches = result?.matches || [];
  const timeline = useMemo(() => buildTimeline(matches), [matches]);
  const counts = useMemo(() => ({ all: matches.length, photo: matches.filter((m) => m.type !== 'video').length, video: matches.filter((m) => m.type === 'video').length }), [matches]);
  const shown = useMemo(
    () => matches.filter((m) => {
      const w = wall(m.takenAt);
      if (kind === 'video' ? m.type !== 'video' : kind === 'photo' && m.type === 'video') return false;
      return (!time.date || w?.date === time.date) && (time.hour == null || w?.hour === time.hour);
    }),
    [matches, kind, time]
  );

  if (!result) return <Navigate to="/scan" replace />;

  const toggle = (id) => setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const exitSelect = () => { setSelecting(false); setSelected(new Set()); };
  const download = async (items) => {
    if (items.length === 1) return downloadMedia(items[0]);
    setZip(0);
    await downloadZip(items, 'my-photos.zip', setZip);
    setZip(null);
  };
  const picked = matches.filter((m) => selected.has(m.id));
  const kinds = [['all', 'All'], ['photo', 'Photos'], ['video', 'Videos']];

  return (
    <section className="px-3 sm:px-4">
      <div className="w-full">
        <div className="flex items-center gap-3 pb-3">
          {result.selfieUrl && <img src={result.selfieUrl} alt="Your selfie" className="h-14 w-14 shrink-0 -scale-x-100 rounded-full border-2 border-night object-cover" />}
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-semibold">Your photos</h1>
            <p className="text-sm text-ink-500">{counts.photo} photos{counts.video > 0 && ` · ${counts.video} videos`}</p>
          </div>
        </div>
        <div className="flex gap-2 pb-3">
          <Link to="/" className="btn-soft flex-1 !px-3 !py-2 sm:flex-none"><ArrowLeft className="h-4 w-4" /> Gallery</Link>
          <Link to="/scan" className="btn-soft flex-1 !px-3 !py-2 sm:flex-none"><FaceIcon className="h-4 w-4" /> Scan again</Link>
        </div>
      </div>

      

      <div className="w-full pt-1">
        {result.pending > 0 && <p role="status" className="mb-3 rounded-xl bg-peach-100 px-4 py-2 text-sm">{result.pending} photos are still being checked for faces. Scan again in a few minutes to see more.</p>}
        <div className="mb-3"><TimeFilter timeline={timeline} date={time.date} hour={time.hour} onChange={setTime} /></div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-skin-100 p-1" role="tablist" aria-label="Type">
            {kinds.map(([k, label]) => (
              <button key={k} role="tab" aria-selected={kind === k} disabled={k !== 'all' && counts[k] === 0} onClick={() => setKind(k)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition disabled:opacity-40 ${kind === k ? 'bg-peach-500 font-bold text-night' : 'text-ink-700'}`}>
                {label} <span className="opacity-70">{counts[k]}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <ZoomControl zoom={zoom} />
            {selecting ? (
              <>
                <button onClick={() => setSelected(new Set(shown.map((m) => m.id)))} className="btn-soft !px-3 !py-2">All</button>
                <button onClick={exitSelect} className="btn-soft !px-3 !py-2" aria-label="Cancel selection"><CloseIcon className="h-4 w-4" /></button>
              </>
            ) : (
              <>
                <button onClick={() => setSelecting(true)} className="btn-soft !px-3 !py-2" aria-label="Select"><SelectIcon className="h-4 w-4" /></button>
                <button onClick={() => download(shown)} disabled={zip !== null || !shown.length} className="btn-primary !px-4 !py-2"><DownloadIcon className="h-4 w-4" /> All ({shown.length})</button>
              </>
            )}
          </div>
        </div>

        <PhotoGrid photos={shown} zoom={zoom} onOpen={setOpen} selecting={selecting} selected={selected} onToggle={toggle} />
        {shown.length === 0 && <p className="py-12 text-center text-ink-500">Nothing here yet.</p>}
      </div>

      {selecting && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-night bg-cream-50/95 px-4 pt-3 backdrop-blur" style={{ paddingBottom: 'max(12px, env(safe-area-inset-bottom))' }}>
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
            <p className="text-sm font-medium">{selected.size} selected</p>
            <button onClick={() => download(picked)} disabled={!selected.size || zip !== null} className="btn-primary !px-5 !py-2.5"><DownloadIcon className="h-4 w-4" /> Download{selected.size > 1 ? ' ZIP' : ''}</button>
          </div>
        </div>
      )}
      {zip !== null && (
        <div className="fixed bottom-24 left-1/2 z-[60] w-[90%] max-w-sm -translate-x-1/2 rounded-2xl border-2 border-night bg-white p-4 shadow-hard">
          <p className="text-sm font-medium">Preparing your download…</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-peach-100"><div className="h-full bg-peach-500 transition-all" style={{ width: `${Math.round(zip * 100)}%` }} /></div>
        </div>
      )}
      {open != null && <Lightbox items={shown} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </section>
  );
}
