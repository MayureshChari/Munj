import { MinusIcon, PlusIcon } from './Icons';

/** Pill with − / + (smaller / larger photos). Pinch or Ctrl+scroll also works. */
export default function ZoomControl({ zoom }) {
  const { cols, min, max, zoomIn, zoomOut } = zoom;
  return (
    <div className="inline-flex items-center gap-1 rounded-full bg-skin-100 p-1" title="Pinch or Ctrl + scroll to zoom">
      <button onClick={zoomOut} disabled={cols >= max} className="flex h-9 w-9 items-center justify-center rounded-full text-ink-700 transition hover:bg-white disabled:opacity-30" aria-label="Smaller photos, show more">
        <MinusIcon className="h-4 w-4" />
      </button>
      <span className="hidden min-w-[3.5rem] text-center text-xs font-medium text-ink-700 sm:inline">{cols} across</span>
      <button onClick={zoomIn} disabled={cols <= min} className="flex h-9 w-9 items-center justify-center rounded-full text-ink-700 transition hover:bg-white disabled:opacity-30" aria-label="Larger photos, show fewer">
        <PlusIcon className="h-4 w-4" />
      </button>
    </div>
  );
}
