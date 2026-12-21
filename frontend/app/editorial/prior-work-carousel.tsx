'use client';

import { LayoutGroup, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

export function PriorWorkCarousel({ count, children }: { count: number; children: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const requested = useRef<number | null>(null);
  const [current, setCurrent] = useState(0);
  const [ready, setReady] = useState(false);
  const id = useId();
  const reduced = useReducedMotion();
  useEffect(() => setReady(true), []);

  function offsets() {
    const slides = Array.from(viewport.current?.querySelectorAll<HTMLElement>('.prior-slide') ?? []);
    const start = slides[0]?.offsetLeft ?? 0;
    return slides.map((slide) => slide.offsetLeft - start);
  }

  function syncScroll() {
    if (!viewport.current) return;
    const points = offsets();
    const position = viewport.current.scrollLeft;
    if (requested.current !== null && Math.abs(points[requested.current] - position) > 2) return;
    requested.current = null;
    setCurrent(points.reduce((nearest, point, index) =>
      Math.abs(point - position) < Math.abs(points[nearest] - position) ? index : nearest, 0));
  }

  function move(to: number) {
    const next = Math.max(0, Math.min(to, count - 1));
    const target = offsets()[next];
    if (!viewport.current || target === undefined) return;
    requested.current = next;
    setCurrent(next);
    viewport.current.scrollTo({ left: target, behavior: reduced ? 'instant' : 'smooth' });
  }

  return <div className="prior-carousel" data-active={current}>
    <LayoutGroup id="stellar-prior-work">
      <div className="prior-controls" data-ready={ready}>
        <div className="prior-status">
          <span aria-live="polite">{String(current + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}</span>
          <span className="prior-meter" aria-hidden="true">
            {Array.from({ length: count }, (_, index) => <span key={index}>
              {index === current && <m.i layoutId={reduced ? undefined : 'prior-position'} />}
            </span>)}
          </span>
        </div>
        <div className="prior-arrows">
          <button type="button" aria-label="Previous Stellar example" aria-disabled={current === 0} aria-controls={id}
            onClick={() => current > 0 && move(current - 1)}><span aria-hidden="true">←</span></button>
          <button type="button" aria-label="Next Stellar example" aria-disabled={current === count - 1} aria-controls={id}
            onClick={() => current < count - 1 && move(current + 1)}><span aria-hidden="true">→</span></button>
        </div>
      </div>
    </LayoutGroup>
    <div id={id} className="prior-window" tabIndex={0} role="region" aria-label="Stellar prior-work use cases"
      ref={viewport} onScroll={syncScroll}
      onScrollEnd={() => { requested.current = null; syncScroll(); }}
      onPointerDown={() => { requested.current = null; }}
      onWheel={() => { requested.current = null; }}
      onKeyDown={(event) => {
        if (event.currentTarget !== event.target || event.altKey || event.ctrlKey || event.metaKey) return;
        const byKey: Record<string, number> = { ArrowLeft: current - 1, ArrowRight: current + 1, Home: 0, End: count - 1 };
        if (!(event.key in byKey)) return;
        event.preventDefault();
        move(byKey[event.key]);
      }}>
      {children}
    </div>
  </div>;
}
