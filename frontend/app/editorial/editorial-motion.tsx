'use client';

import { LazyMotion } from 'motion/react';
import { useEffect, useRef, type ReactNode } from 'react';

export function EditorialMotion({ children }: { children: ReactNode }) {
  const pending = useRef<IntersectionObserver | null>(null);
  useEffect(() => () => pending.current?.disconnect(), []);

  async function loadFeatures() {
    const chapters = document.querySelectorAll('.journey, .faq-list');
    if (chapters.length && 'IntersectionObserver' in window) {
      await new Promise<void>((resolve) => {
        const observer = new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return;
          observer.disconnect();
          pending.current = null;
          resolve();
        }, { rootMargin: '0px 0px 480px' });
        pending.current = observer;
        chapters.forEach((chapter) => observer.observe(chapter));
      });
    }
    return (await import('./motion-features')).default;
  }

  return <LazyMotion features={loadFeatures} strict>{children}</LazyMotion>;
}
