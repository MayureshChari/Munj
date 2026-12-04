import { useMemo } from 'react';

/**
 * Flexible masonry: every item keeps its own natural shape and goes into the
 * currently shortest column, so there is no fixed grid. Reading order stays
 * left-to-right like Pinterest.
 * aspect(item) -> width/height.  render(item, index) -> element with a key.
 */
export default function Masonry({ items, cols, gap, aspect, extra = 0, render, containerRef, style }) {
  const columns = useMemo(() => {
    const cs = Array.from({ length: cols }, () => ({ h: 0, items: [] }));
    items.forEach((item, index) => {
      let target = cs[0];
      for (const c of cs) if (c.h < target.h) target = c;
      target.items.push({ item, index });
      target.h += 1 / (aspect(item, index) || 1) + extra;
    });
    return cs;
  }, [items, cols, aspect, extra]);

  return (
    <div ref={containerRef} className="flex items-start" style={{ gap, touchAction: 'pan-y', ...style }}>
      {columns.map((c, ci) => (
        <div key={ci} className="flex min-w-0 flex-1 flex-col" style={{ gap }}>
          {c.items.map(({ item, index }) => render(item, index))}
        </div>
      ))}
    </div>
  );
}
