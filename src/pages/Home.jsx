import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { config } from '../config';
import { useServerStatus } from '../context/ServerStatus';
import { useGridZoom } from '../lib/useGridZoom';
import { fmtDayLong } from '../lib/time';
import { Splash, Wave } from '../components/Decor';
import Header from '../components/Header';
import LogoMark from '../components/LogoMark';
import { CameraIcon, DownloadIcon, PhotoIcon } from '../components/Icons';
import Lightbox from '../components/Lightbox';
import PhotoGrid from '../components/PhotoGrid';
import TimeFilter from '../components/TimeFilter';
import ZoomControl from '../components/ZoomControl';

const steps = [
  { icon: PhotoIcon, title: 'Browse by time', text: 'Pick a day and time, or just scroll.', bg: 'bg-sun' },
  { icon: CameraIcon, title: 'Take a selfie', text: config.faceSearchEnabled ? 'The camera scans your face. No sign-up.' : 'Face search is coming soon. For now, browse by time.', bg: 'bg-bubble' },
  { icon: DownloadIcon, title: 'Save your photos', text: config.faceSearchEnabled ? 'See every photo and video of you. Download the originals.' : 'Open any photo or video and download the original.', bg: 'bg-peach-400' },
];

export default function Home() {
  const navigate = useNavigate();
  const { reportOffline } = useServerStatus();
  const [params, setParams] = useSearchParams();
  const date = params.get('date') || null;
  const hour = params.get('hour') ? Number(params.get('hour')) : null;

  const [timeline, setTimeline] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [total, setTotal] = useState(0);
  const [cursor, setCursor] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const token = useRef(0);
  const sentinel = useRef(null);
  const zoom = useGridZoom('frames.cards', { mobileDefault: 2, desktopDefault: 5 });

  const fail = useCallback((e) => (e.offline ? reportOffline() : setError(e.message || 'Something went wrong.')), [reportOffline]);

  useEffect(() => {
    api.timeline().then(setTimeline).catch(fail);
  }, [fail]);

  useEffect(() => {
    const t = ++token.current;
    setLoading(true); setError(''); setPhotos([]); setCursor(null);
    api.listPhotos({ date, hour }).then((r) => {
      if (t !== token.current) return;
      setPhotos(r.photos); setTotal(r.total); setCursor(r.nextCursor); setLoading(false);
    }).catch((e) => { if (t === token.current) { setLoading(false); fail(e); } });
  }, [date, hour, fail]);

  const more = useCallback(() => {
    if (!cursor || loading || error) return; // after a failure, wait for the visitor to retry
    const t = token.current;
    setLoading(true);
    api.listPhotos({ date, hour, cursor }).then((r) => {
      if (t !== token.current) return;
      setPhotos((p) => [...p, ...r.photos]); setCursor(r.nextCursor); setLoading(false);
    }).catch((e) => { setLoading(false); fail(e); });
  }, [cursor, loading, error, date, hour, fail]);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && more(), { rootMargin: '900px' });
    io.observe(el);
    return () => io.disconnect();
  }, [more]);

  const setFilter = ({ date: d, hour: h }) => {
    const q = {};
    if (d) q.date = d;
    if (h != null) q.hour = String(h);
    setParams(q, { replace: true });
  };
  const soon = !config.faceSearchEnabled;
  const toGallery = () => document.getElementById('gallery')?.scrollIntoView({ behavior: 'smooth' });

  return (
    <>
      <section className="relative overflow-hidden bg-cream-50 pb-24 sm:pb-32">
        <Splash className="absolute -top-4 right-4 h-28 w-28 sm:right-24 sm:h-40 sm:w-40" />
        <Splash flip className="absolute left-0 top-44 h-16 w-16 opacity-80 sm:top-40 sm:h-36 sm:w-36 sm:opacity-90" />
        <Header />
        <div className="relative z-10 mx-auto max-w-4xl px-4 pt-6 text-center sm:pt-14">
          <h1 className="display text-[clamp(2.6rem,10.5vw,6rem)]">
            <span className="block text-peach-500" style={{ WebkitTextStroke: '2px #1a1f22', paintOrder: 'stroke fill' }}>Mayuresh’s</span>
            <span className="block whitespace-nowrap text-night">Munj Moments</span>
          </h1>
          <p className="mx-auto mt-6 max-w-md text-base leading-relaxed text-ink-700 sm:text-lg">{soon ? 'Browse every photo and video from Mayuresh’s Munj ceremony. Finding yourself by face is coming soon.' : 'Take a selfie and we’ll find every photo and video of you from Mayuresh’s Munj ceremony.'}</p>
          <div className="mx-auto mt-7 flex max-w-xs flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:items-center">
            <button onClick={() => navigate('/scan')} className="btn-primary !px-8 !py-3.5 w-full sm:w-auto">Find my photos{soon && <span className="ml-1 rounded-full border-2 border-night bg-cream-50 px-2 py-0.5 text-[10px] font-extrabold uppercase">Soon</span>}</button>
            <button onClick={toGallery} className="btn-soft !py-3.5 w-full sm:w-auto">Browse photos</button>
          </div>
        </div>
        <div className="absolute inset-x-0 bottom-0"><Wave fill="#1a1f22" className="h-24 sm:h-36" /></div>
      </section>

      <section id="gallery" className="scroll-mt-4 px-3 pb-16 pt-6 sm:px-4">
        <div className="w-full">
          <div className="mb-5 flex items-end justify-between gap-4 px-1">
            <h2 className="display text-3xl italic text-cream-50 sm:text-6xl">All the <span className="block text-peach-500">photos</span></h2>
            <ZoomControl zoom={zoom} />
          </div>
          <div className="mb-4 px-1">
            <TimeFilter dark timeline={timeline} date={date} hour={hour} onChange={setFilter} />
            <p className="mt-3 text-sm text-cream-200/80">
              <b className="text-cream-50">{total.toLocaleString('en-IN')}</b> photos &amp; videos{date && ` · ${fmtDayLong(date)}`}
            </p>
          </div>

          {error && (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-center text-red-700">
              {error} <button onClick={() => setError('')} className="ml-2 font-bold underline underline-offset-4">Try again</button>
            </p>
          )}
          <PhotoGrid dark photos={photos} zoom={zoom} onOpen={setOpen} />
          {loading && (
            <div className="grid grid-cols-3 gap-1 sm:grid-cols-6">
              {Array.from({ length: 12 }, (_, i) => <div key={i} className="skeleton aspect-square rounded-lg" />)}
            </div>
          )}
          {!loading && !error && photos.length === 0 && (
            <p className="py-16 text-center text-cream-200">
              {timeline && timeline.total === 0 ? 'No photos have been added yet. Please check back soon.' : 'No photos at this time.'}
            </p>
          )}
          {!loading && photos.length > 0 && !cursor && <p className="py-6 text-center text-sm text-cream-200/60">That’s everything for this time.</p>}
          <div ref={sentinel} className="h-1" />
        </div>
      </section>

      <div className="bg-night"><Wave fill="#fdf6ea" className="h-16 sm:h-28" /></div>
      <section className="bg-cream-50 px-4 pb-16 pt-6 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <h2 className="display text-3xl italic text-night sm:text-5xl">How it <span className="text-peach-500">works!</span></h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {steps.map((s, i) => (
              <div key={s.title} className={`rounded-3xl border-2 border-night p-6 shadow-hard-lg ${s.bg}`}>
                <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-night bg-cream-50"><s.icon className="h-6 w-6" /></div>
                <p className="display mt-4 text-2xl">{i + 1}. {s.title}</p>
                <p className="mt-2 text-ink-900">{s.text}</p>
              </div>
            ))}
          </div>
          <div className="mt-14 text-center sm:mt-20">
            <h2 className="display text-3xl italic sm:text-5xl">Let’s find your moment <span className="block text-peach-500">of happiness</span></h2>
            <button onClick={() => navigate('/scan')} className="btn-primary mt-8 !px-8 !py-3.5"><CameraIcon className="h-5 w-5" /> Scan my face{soon && <span className="ml-1 rounded-full border-2 border-night bg-cream-50 px-2 py-0.5 text-[10px] font-extrabold uppercase">Coming soon</span>}</button>
          </div>
        </div>
      </section>

      <footer className="bg-night px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-8 text-center text-sm text-cream-200/80">
        <LogoMark className="mx-auto mb-3 h-16 w-16" />
        <p className="logo-word text-2xl text-peach-500">{config.siteName.toUpperCase()}</p>
        <p className="mt-2">Need help finding your photos? Call {config.studioPhone}</p>
        {!soon && <p className="mt-1 text-xs text-cream-200/60">Your selfie is used only to find your photos and is never stored on this website.</p>}
      </footer>

      {open != null && <Lightbox items={photos} index={open} onIndex={setOpen} onClose={() => setOpen(null)} />}
    </>
  );
}
