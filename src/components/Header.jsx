import { Link, NavLink, useNavigate } from 'react-router-dom';
import { config } from '../config';
import { useServerStatus } from '../context/ServerStatus';
import { CameraIcon } from './Icons';
import LogoMark from './LogoMark';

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
  return (
    <span className="flex items-center gap-2 sm:gap-3">
      <LogoMark className="h-10 w-10 shrink-0 min-[400px]:h-11 min-[400px]:w-11 sm:h-16 sm:w-16" />
      <span className="flex flex-col leading-none">
        <span className="text-[9px] font-extrabold uppercase tracking-[0.28em] text-night sm:text-xs">Mayuresh’s</span>
        <span className="logo-word mt-0.5 whitespace-nowrap text-[15px] leading-none text-peach-500 min-[400px]:text-lg sm:text-4xl">{config.siteName.toUpperCase()}</span>
      </span>
    </span>
  );
}

export default function Header() {
  const navigate = useNavigate();
  const link = 'flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-extrabold uppercase tracking-wide transition sm:px-3';
  return (
    <header className="relative z-20 flex min-h-[4.25rem] items-center justify-between gap-2 px-3 sm:min-h-[5.5rem] pt-[env(safe-area-inset-top)] sm:px-8">
      <Link to="/" aria-label={config.siteName} className="rounded-full"><Logo /></Link>
      <nav className="flex min-w-0 items-center gap-1 sm:gap-2">
        <NavLink to="/" end className={({ isActive }) => `${link} max-[399px]:hidden ${isActive ? 'bg-night text-cream-50' : 'text-night hover:bg-cream-200'}`}>Gallery</NavLink>
        <button onClick={() => navigate('/scan')} className={`${link} text-night hover:bg-cream-200`}>
          <CameraIcon className="h-4 w-4" /> <span className="hidden sm:inline">Find me</span>
        </button>
        <StatusDot />
      </nav>
    </header>
  );
}
