import { Link, NavLink, useNavigate } from 'react-router-dom';
import { config } from '../config';
import { useServerStatus } from '../context/ServerStatus';
import { CameraIcon } from './Icons';

function StatusDot() {
  const { status } = useServerStatus();
  const map = { checking: ['bg-peach-400', 'Connecting'], online: ['bg-emerald-500', 'Server online'], offline: ['bg-red-500', 'Server offline'] };
  const [dot, label] = map[status];
  return (
    <span className="flex h-9 min-w-9 items-center justify-center gap-1.5 rounded-full border-2 border-night bg-white px-0 text-[11px] font-bold uppercase sm:px-3" title={label}>
      <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
      {config.useMock && <span className="hidden sm:inline">Demo</span>}
    </span>
  );
}

export function Logo() {
  return <span className="logo-word whitespace-nowrap text-lg text-peach-500 sm:text-4xl">{config.siteName.toUpperCase()}</span>;
}

export default function Header() {
  const navigate = useNavigate();
  const link = 'flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-extrabold uppercase tracking-wide transition sm:px-3';
  return (
    <header className="relative z-20 flex h-16 items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] sm:px-8">
      <Link to="/" aria-label={config.siteName}><Logo /></Link>
      <nav className="flex min-w-0 items-center gap-1 sm:gap-2">
        <NavLink to="/" end className={({ isActive }) => `${link} ${isActive ? 'bg-night text-cream-50' : 'text-night hover:bg-cream-200'}`}>Gallery</NavLink>
        <button onClick={() => navigate('/scan')} className={`${link} text-night hover:bg-cream-200`}>
          <CameraIcon className="h-4 w-4" /> <span className="hidden sm:inline">Find me</span>
        </button>
        <StatusDot />
      </nav>
    </header>
  );
}
