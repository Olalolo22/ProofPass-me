'use client';

import { animate, inView } from 'motion';
import { useEffect, useRef, type ReactNode } from 'react';

const easing = [0.22, 1, 0.36, 1] as const;

export function HomeMotion({ children }: { children: ReactNode }) {
  const homeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const home = homeRef.current;
    if (!home) return;

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let disconnect: (() => void) | undefined;
    const running = new Map<Element, ReturnType<typeof animate>[]>();
    const revealed = new WeakSet<Element>();

    const cleanUp = () => {
      disconnect?.();
      disconnect = undefined;
      running.forEach((animations) => animations.forEach((animation) => animation.cancel()));
      running.clear();
    };

    const configure = () => {
      cleanUp();
      if (preference.matches) return;
      if (!('IntersectionObserver' in window)) return;

      const groups = [...home.querySelectorAll<HTMLElement>('[data-home-reveal]')].filter((group) => {
        // Restored scroll positions and deep links should open on fully visible content.
        return group.getBoundingClientRect().top >= window.innerHeight && !revealed.has(group);
      });
      if (!groups.length) return;

      disconnect = inView(groups, (group) => {
        revealed.add(group);
        if (group.contains(document.activeElement)) return;
        if (group.getBoundingClientRect().top < 0) return;

        const animations = [...group.querySelectorAll<HTMLElement>('[data-motion-item]')].map((item, index) =>
          animate(item, { opacity: [0.25, 1], y: [22, 0] }, {
            duration: 0.42,
            delay: Math.min(index, 3) * 0.065,
            ease: [...easing],
          }),
        );
        running.set(group, animations);
        void Promise.all(animations).then(() => {
          if (running.get(group) === animations) running.delete(group);
        });
      }, { amount: 0.12 });
    };

    configure();
    preference.addEventListener('change', configure);
    return () => {
      preference.removeEventListener('change', configure);
      cleanUp();
    };
  }, []);

  return <div ref={homeRef} className="public-home">{children}</div>;
}
