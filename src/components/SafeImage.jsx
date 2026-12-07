import { useEffect, useState } from 'react';
import { PhotoIcon } from './Icons';

/**
 * <img> that survives a failed request: retries once (cache-busted), then
 * shows a quiet placeholder instead of a broken-image icon.
 */
export default function SafeImage({ src, className = '', alt = '', ...rest }) {
  const [tries, setTries] = useState(0);
  const [failed, setFailed] = useState(false);

  useEffect(() => { setTries(0); setFailed(false); }, [src]);

  if (failed) {
    return (
      <span className="absolute inset-0 flex items-center justify-center bg-cream-100 text-ink-400" role="img" aria-label="Photo unavailable">
        <PhotoIcon className="h-8 w-8 opacity-60" />
      </span>
    );
  }
  const url = tries ? `${src}${src.includes('?') ? '&' : '?'}retry=${tries}` : src;
  return (
    <img
      {...rest}
      src={url}
      alt={alt}
      className={className}
      onError={() => {
        if (tries < 1) setTimeout(() => setTries((t) => t + 1), 1200);
        else setFailed(true);
      }}
    />
  );
}
