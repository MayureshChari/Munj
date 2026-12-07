import { useLocation, useNavigate } from 'react-router-dom';
import { config } from '../config';
import { CameraIcon } from './Icons';
import Header from './Header';

export default function Layout({ children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const isHome = pathname === '/';
  const hideFab = !config.faceSearchEnabled || pathname === '/scan' || pathname === '/my-photos';
  return (
    <div className={`min-h-app overflow-x-hidden text-ink-900 ${isHome ? 'bg-night' : 'bg-cream-50'}`}>
      {isHome ? (
        children
      ) : (
        <div className="min-h-app bg-cream-50">
          <Header />
          <main>{children}</main>
          <footer className="mt-12 px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] text-center text-sm text-ink-500 sm:mt-16">
            <p className="font-bold uppercase tracking-wide text-night">© {config.siteName}</p>
            <p className="mt-1">Need help finding your photos? Call {config.studioPhone}</p>
            {config.faceSearchEnabled && <p className="mt-2 text-xs">Your selfie is used only to find your photos and is never stored on this website.</p>}
          </footer>
        </div>
      )}
      {!hideFab && (
        <button
          onClick={() => navigate('/scan')}
          aria-label="Find me by face"
          style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom))', right: 'calc(1.25rem + env(safe-area-inset-right))' }}
          className="fixed z-40 flex h-14 w-14 animate-bob items-center justify-center rounded-full border-2 border-night bg-peach-500 text-night shadow-hard transition hover:scale-110 active:scale-90"
        >
          <CameraIcon className="h-6 w-6" />
        </button>
      )}
    </div>
  );
}
