'use client';

import { animate, inView } from 'motion';
import { useEffect } from 'react';

const beats = {
  title: { travel: 18, duration: .4, delay: 0 },
  surface: { travel: 30, duration: .67, delay: .095 },
  detail: { travel: 12, duration: .37, delay: .18 },
} as const;

export function ChapterReveal() {
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const targets = Array.from(document.querySelectorAll<HTMLElement>('#main [data-chapter-beat]'));
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const running = new Set<ReturnType<typeof animate>>();
    const shown = new WeakSet(targets.filter((target) => target.getBoundingClientRect().top < innerHeight));
    let disconnect: (() => void) | undefined;

    const stop = () => {
      disconnect?.();
      running.forEach((animation) => animation.cancel());
      running.clear();
    };
    const followPreference = () => {
      stop();
      if (preference.matches) return;
      disconnect = inView(targets.filter((target) => !shown.has(target)), (target) => {
        shown.add(target as HTMLElement);
        if (target.contains(document.activeElement) || target.getBoundingClientRect().top < 64) return;
        const kind = (target as HTMLElement).dataset.chapterBeat as keyof typeof beats;
        const { travel, duration, delay } = beats[kind];
        const animation = animate(target, { opacity: [0.92, 1], transform: [`translateY(${travel}px)`, 'none'] }, {
          duration, delay, ease: [0.22, 1, 0.36, 1],
        });
        running.add(animation);
        animation.then(() => running.delete(animation)).catch(() => {});
      }, { amount: 0.12, margin: '0px 0px -4% 0px' });
    };
    followPreference();
    preference.addEventListener('change', followPreference);
    return () => {
      stop();
      preference.removeEventListener('change', followPreference);
    };
  }, []);

  return null;
}
