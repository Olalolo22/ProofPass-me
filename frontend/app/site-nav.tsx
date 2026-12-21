'use client';

import { useRef, useState } from 'react';
import { meDemoLabel, meDemoUrl } from './me-project';

export function SiteNav({ home = false }: { home?: boolean }) {
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const base = home ? '' : '/';

  return <header className="masthead">
    <nav className="wrap nav" aria-label="Main navigation"
      onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false);
          toggle.current?.focus();
        }
      }}>
      <a className="brand" href="/"><img src={home ? '/logo.svg' : '/logo-light.svg'} width="28" height="28" alt="" />ProofPass<span>.</span></a>
      {home && <a className="button button-small home-quick-demo" href={meDemoUrl}>{meDemoLabel}</a>}
      <button ref={toggle} className="nav-toggle site-menu" type="button" aria-expanded={open}
        aria-controls="site-links" onClick={() => setOpen(!open)}>
        {home ? <><svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg><span className="visually-hidden">Menu</span></> : 'Menu'}
      </button>
      <div className="nav-links site-links" id="site-links" data-open={open}
        onClick={(event) => {
          const target = (event.target as HTMLElement).closest('a');
          if (!target) return;
          if (target.getAttribute('href')?.startsWith('#')) {
            document.getElementById(target.hash.slice(1))?.focus({ preventScroll: true });
          }
          setOpen(false);
        }}>
        <a href={`${base}#how`}>How it works</a>
        <a href={`${base}#vision`}>{home ? 'Use cases' : 'Markets'}</a>
        <a href={`${base}#trust`}>Trust model</a>
        {home && <a href="#research">Research</a>}
        <a href="/docs/">Docs</a>
        {home ? <a className="button button-small home-wide-demo" href={meDemoUrl}>{meDemoLabel}</a> :
          <a className="button button-small" href="/app">Launch app <span aria-hidden="true">↗</span></a>}
      </div>
    </nav>
  </header>;
}
