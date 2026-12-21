'use client';

import { AnimatePresence, LayoutGroup, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useId, useState } from 'react';

type UseCase = {
  id: string;
  name: string;
  environment: string;
  credential: string;
  summary: string;
  rule: string;
  action: string;
  href: string;
  link: string;
};

function CaseDetails({ item }: { item: UseCase }) {
  return <>
    <p className="home-label">{item.environment}</p>
    <h3>{item.name}</h3>
    <p>{item.summary}</p>
    <dl className="case-facts">
      <div><dt>Credential</dt><dd>{item.credential}</dd></div>
      <div><dt>What gets gated</dt><dd>{item.rule}</dd></div>
      <div><dt>How it behaves</dt><dd>{item.action}</dd></div>
    </dl>
    <a className="home-text-link" href={item.href}>{item.link}</a>
  </>;
}

export function UseCaseExplorer({ cases }: { cases: readonly UseCase[] }) {
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState(false);
  const id = useId();
  const reduced = useReducedMotion();
  useEffect(() => setReady(true), []);

  return <LayoutGroup id="use-case-explorer">
    <div className="case-explorer">
      <div className="case-select" role="group" aria-label="Choose a use case">
        {cases.map((item, index) => <button type="button" className="editorial-control" key={item.id}
          disabled={!ready} onClick={() => setActive(index)} aria-pressed={index === active} aria-controls={id}>
          <span className="case-select-name">{item.name}</span>
          <span className="case-select-env">{item.environment}</span>
          {index === active && <m.span className="editorial-marker" layoutId={reduced ? undefined : 'case-indicator'} />}
        </button>)}
      </div>
      <div className="case-window" id={id}>
        <AnimatePresence initial={false} mode="popLayout">
          <m.article key={cases[active].id} className="case-panel"
            initial={reduced ? false : { opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? undefined : { opacity: 0, x: -10 }}
            transition={{ duration: reduced ? 0 : 0.25 }}
          >
            <CaseDetails item={cases[active]} />
          </m.article>
        </AnimatePresence>
      </div>
    </div>
    <noscript>
      <div className="case-fallback">
        {cases.slice(1).map((item) => <article className="case-panel" key={item.id}><CaseDetails item={item} /></article>)}
      </div>
    </noscript>
  </LayoutGroup>;
}
