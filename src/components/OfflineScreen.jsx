import { useState } from 'react';
import { config } from '../config';
import { useServerStatus } from '../context/ServerStatus';
import { RefreshIcon, WifiOffIcon } from './Icons';

export default function OfflineScreen() {
  const { check, lastChecked } = useServerStatus();
  const [trying, setTrying] = useState(false);

  const retry = async () => {
    setTrying(true);
    await check();
    setTimeout(() => setTrying(false), 400);
  };

  return (
    <section className="mx-auto flex min-h-[70vh] max-w-xl items-center px-4 py-16">
      <div className="card w-full animate-rise text-center">
        <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-peach-100 text-peach-600">
          <WifiOffIcon className="h-8 w-8" />
        </div>
        <h1 className="font-display text-2xl font-semibold">Photo server is offline</h1>
        <p className="mt-3 text-ink-700">The studio’s photo server is resting right now, so photos can’t be loaded or searched.</p>
        <p className="mt-2 text-sm text-ink-500">
          This page checks again automatically. You can also call the studio at <span className="whitespace-nowrap font-medium text-ink-700">{config.studioPhone}</span>.
        </p>
        <button onClick={retry} disabled={trying} className="btn-primary mx-auto mt-6">
          <RefreshIcon className={`h-5 w-5 ${trying ? 'animate-spin' : ''}`} />
          {trying ? 'Checking…' : 'Try again'}
        </button>
        {lastChecked && (
          <p className="mt-4 text-xs text-ink-400">
            Last checked at {lastChecked.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
        )}
      </div>
    </section>
  );
}
