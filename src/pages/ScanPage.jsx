import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { config } from '../config';
import { useMatches } from '../context/Matches';
import { useServerStatus } from '../context/ServerStatus';
import { ArrowLeft, CameraIcon, CheckIcon, FaceIcon, FlipIcon, RefreshIcon, ShieldIcon } from '../components/Icons';

const MAX_SIDE = 1024;

function canvasToBlob(canvas) {
  return new Promise((res) => canvas.toBlob((b) => res(b), 'image/jpeg', 0.9));
}

async function fileToResizedBlob(file) {
  const img = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * scale);
  c.height = Math.round(img.height * scale);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return canvasToBlob(c);
}

async function demoSelfie() {
  const c = document.createElement('canvas');
  c.width = 600;
  c.height = 750;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 750);
  grd.addColorStop(0, '#fbbf9f');
  grd.addColorStop(1, '#ffe8da');
  g.fillStyle = grd;
  g.fillRect(0, 0, 600, 750);
  g.fillStyle = '#e0a87a';
  g.beginPath();
  g.ellipse(300, 330, 120, 155, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#2a1408';
  g.beginPath();
  g.ellipse(300, 230, 130, 70, 0, Math.PI, Math.PI * 2);
  g.fill();
  g.fillStyle = '#c0283a';
  g.beginPath();
  g.arc(300, 262, 7, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#f4a47c';
  g.fillRect(150, 560, 300, 190);
  return canvasToBlob(c);
}

const progressSteps = ['Uploading selfie', 'Detecting face', 'Searching the album', 'Gathering your moments'];

export default function ScanPage() {
  const navigate = useNavigate();
  const { reportOffline } = useServerStatus();
  const { save } = useMatches();

  const [stage, setStage] = useState('intro'); // intro | camera | review | matching | nomatch
  const [consent, setConsent] = useState(false);
  const [facing, setFacing] = useState('user');
  const [camError, setCamError] = useState('');
  const [blob, setBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileRef = useRef(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  const startCamera = useCallback(
    async (mode = facing) => {
      setCamError('');
      stopCamera();
      if (!navigator.mediaDevices?.getUserMedia) {
        setCamError('Live camera isn’t available in this browser. Use “Open phone camera” below instead.');
        setStage('camera');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 1280 } },
          audio: false,
        });
        streamRef.current = stream;
        setStage('camera');
        requestAnimationFrame(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
        });
      } catch (e) {
        setStage('camera');
        setCamError(
          e?.name === 'NotAllowedError'
            ? 'Camera permission was denied. Please allow camera access in your browser settings, or use “Open phone camera”.'
            : 'We couldn’t start the camera. You can use “Open phone camera” instead.'
        );
      }
    },
    [facing, stopCamera]
  );

  const setCaptured = (b) => {
    setBlob(b);
    setPreviewUrl(URL.createObjectURL(b));
    stopCamera();
    setStage('review');
  };

  const capture = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    const scale = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
    const c = document.createElement('canvas');
    c.width = Math.round(v.videoWidth * scale);
    c.height = Math.round(v.videoHeight * scale);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    setCaptured(await canvasToBlob(c));
  };

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    try {
      setCaptured(await fileToResizedBlob(f));
    } catch {
      setCamError('That image could not be read. Please try again.');
    }
  };

  const flip = () => {
    const next = facing === 'user' ? 'environment' : 'user';
    setFacing(next);
    startCamera(next);
  };

  const retake = () => {
    setBlob(null);
    setPreviewUrl('');
    startCamera();
  };

  const search = async () => {
    setStage('matching');
    setError('');
    setProgress(0);
    try {
      const res = await api.matchFace(blob, { onProgress: ({ step }) => setProgress(step) });
      if (!res.matches?.length) {
        setStage('nomatch');
        return;
      }
      save({ matches: res.matches, selfieUrl: previewUrl, total: res.total, pending: res.pending });
      navigate('/my-photos');
    } catch (e) {
      if (e.offline) return reportOffline();
      setError(e.message || 'Something went wrong while searching.');
      setStage('review');
    }
  };

  // Phase 1: face search is switched off. No camera, no selfie upload, no matching.
  // Everything below stays in place; set VITE_FACE_SEARCH=true when the real backend exists.
  if (!config.faceSearchEnabled) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
        <Link to="/" className="btn-soft">
          <ArrowLeft className="h-4 w-4" /> Gallery
        </Link>
        <div className="card mt-8 animate-rise text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-peach-100 text-peach-600">
            <FaceIcon className="h-10 w-10" />
          </div>
          <span className="mt-5 inline-block rounded-full border-2 border-night bg-sun px-3 py-1 text-xs font-extrabold uppercase">Coming soon</span>
          <h1 className="mt-3 font-display text-3xl font-semibold">Find my photos</h1>
          <p className="mx-auto mt-3 max-w-sm text-ink-700">
            Finding your photos by face isn’t ready yet. Until then, you can browse every photo and video by day and time.
          </p>
          <Link to="/" className="btn-primary mx-auto mt-6">Browse all photos</Link>
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <Link to="/" className="btn-soft">
        <ArrowLeft className="h-4 w-4" /> Gallery
      </Link>

      <div className="mt-6 text-center">
        <h1 className="font-display text-3xl font-semibold sm:text-4xl">Find my photos</h1>
      </div>

      {error && stage !== 'matching' && (
        <p className="mx-auto mt-6 max-w-md rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-center text-red-700">{error}</p>
      )}

      {/* hidden native-camera fallback (opens the phone camera directly) */}
      <input ref={fileRef} type="file" accept="image/*" capture="user" className="hidden" onChange={onFile} />

      {stage === 'intro' && (
        <div className="card mt-8 animate-rise text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-peach-100 text-peach-600">
            <FaceIcon className="h-10 w-10" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-semibold">Scan your face</h2>
          <ul className="mx-auto mt-4 max-w-sm space-y-2 text-left text-ink-700">
            {['Find good light — face a window or lamp', 'Remove sunglasses or masks', 'Keep your face inside the oval'].map((t) => (
              <li key={t} className="flex items-start gap-2">
                <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-peach-500" /> {t}
              </li>
            ))}
          </ul>
          <label className="mx-auto mt-6 flex max-w-sm cursor-pointer items-start gap-3 rounded-xl border border-skin-200 bg-cream-50 p-3 text-left text-sm text-ink-700">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-[#c95f33]"
            />
            <span>
              I agree that my selfie is sent to the studio’s photo server only to find my photographs. It is not stored on this website.
            </span>
          </label>
          <button disabled={!consent} onClick={() => startCamera()} className="btn-primary mt-6 w-full max-w-sm">
            <CameraIcon className="h-5 w-5" /> Open camera
          </button>
          <p className="mt-4 flex items-center justify-center gap-1.5 text-xs text-ink-500">
            <ShieldIcon className="h-4 w-4" /> Secure connection to the studio server
          </p>
        </div>
      )}

      {stage === 'camera' && (
        <div className="mt-8 animate-rise">
          <div className="relative mx-auto aspect-[3/4] max-h-[62dvh] w-full max-w-md overflow-hidden rounded-3xl border-2 border-peach-300 bg-ink-900 shadow-soft">
            {!camError ? (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`}
                />
                {/* oval face guide */}
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="relative h-[58%] w-[62%] rounded-[50%] border-2 border-dashed border-peach-200 shadow-[0_0_0_9999px_rgba(74,51,40,.45)]">
                    <span className="absolute left-0 right-0 h-0.5 animate-scan bg-gradient-to-r from-transparent via-peach-200 to-transparent" />
                  </div>
                </div>
                <p className="absolute inset-x-0 top-[12%] text-center text-xs font-medium uppercase tracking-widest text-peach-100">
                  Align your face
                </p>
              </>
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-4 p-8 text-center">
                <p className="text-cream-100">{camError}</p>
              </div>
            )}
          </div>

          <div className="mt-6 flex items-center justify-center gap-6">
            {!camError && (
              <button onClick={flip} className="btn-soft h-12 w-12 !p-0" aria-label="Switch camera">
                <FlipIcon />
              </button>
            )}
            {!camError && (
              <button
                onClick={capture}
                aria-label="Capture selfie"
                className="flex h-20 w-20 items-center justify-center rounded-full border-4 border-peach-200 bg-peach-500 shadow-soft transition active:scale-95"
              >
                <span className="h-14 w-14 rounded-full border-2 border-white/70" />
              </button>
            )}
            {!camError && <span className="h-12 w-12" />}
          </div>

          <div className="mt-6 flex flex-col items-center gap-3">
            <button onClick={() => fileRef.current?.click()} className="btn-soft py-3">
              <CameraIcon className="h-4 w-4" /> Open phone camera
            </button>
            {config.useMock && (
              <button onClick={async () => setCaptured(await demoSelfie())} className="text-sm text-peach-600 underline underline-offset-4">
                No camera? Use a demo selfie
              </button>
            )}
          </div>
        </div>
      )}

      {stage === 'review' && previewUrl && (
        <div className="mt-8 animate-rise text-center">
          <div className="mx-auto aspect-[3/4] max-h-[50dvh] w-full max-w-xs overflow-hidden rounded-3xl border-2 border-peach-300 shadow-soft">
            <img src={previewUrl} alt="Your selfie" className={`h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`} />
          </div>
          <p className="mt-5 text-lg text-ink-700">Is your face clear and well lit?</p>
          <div className="mt-5 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <button onClick={retake} className="btn-soft w-full max-w-xs py-3 sm:w-auto">
              <RefreshIcon className="h-4 w-4" /> Retake
            </button>
            <button onClick={search} className="btn-primary w-full max-w-xs sm:w-auto">
              <FaceIcon className="h-5 w-5" /> Find my photos
            </button>
          </div>
        </div>
      )}

      {stage === 'matching' && (
        <div className="card mt-8 animate-rise text-center">
          <div className="relative mx-auto h-40 w-40">
            <div className="absolute inset-0 animate-spin rounded-full border-4 border-peach-100 border-t-peach-500" />
            <div className="absolute inset-7 overflow-hidden rounded-full">
              {previewUrl && <img src={previewUrl} alt="" className={`h-full w-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`} />}
              <span className="absolute left-0 right-0 h-0.5 animate-scan bg-peach-300" />
            </div>
          </div>
          <h2 className="mt-6 font-display text-2xl font-semibold">Searching the album…</h2>
          <ol className="mx-auto mt-5 max-w-xs space-y-2 text-left">
            {progressSteps.map((s, i) => (
              <li key={s} className={`flex items-center gap-3 transition ${i <= progress ? 'text-ink-900' : 'text-ink-400'}`}>
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs ${
                    i < progress ? 'border-night bg-peach-500 text-night' : i === progress ? 'border-peach-500 text-peach-600' : 'border-skin-200'
                  }`}
                >
                  {i < progress ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}
                </span>
                {s}
                {i === progress && <span className="ml-auto h-1.5 w-1.5 animate-ping rounded-full bg-peach-500" />}
              </li>
            ))}
          </ol>
          <p className="mt-5 text-xs text-ink-500">Large albums can take up to a minute.</p>
        </div>
      )}

      {stage === 'nomatch' && (
        <div className="card mt-8 animate-rise text-center">
                    <h2 className="font-display text-2xl font-semibold">No photos found yet</h2>
          <p className="mx-auto mt-3 max-w-sm text-ink-700">
            We couldn’t find a match. Try again in brighter light, facing the camera directly — or check back later as the studio adds more photos.
          </p>
          <button onClick={retake} className="btn-primary mt-6">
            <RefreshIcon className="h-5 w-5" /> Try again
          </button>
        </div>
      )}
    </section>
  );
}
