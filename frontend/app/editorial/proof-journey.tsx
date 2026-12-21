'use client';

import { AnimatePresence, LayoutGroup, useMotionValueEvent, useReducedMotion, useScroll } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useId, useRef, useState } from 'react';

type Step = { title: string; detail: string; label: string; boundary: string };
const ease = [0.22, 1, 0.36, 1] as const;
const wide = '(min-width: 900px) and (min-height: 620px)';
const layers = ['Document', 'Proof', 'Pass', 'App'] as const;

function LayerMark({ layer }: { layer: number }) {
  if (layer === 0) return <><path d="M42 46h34l14 14v43H42zM76 46v14h14M51 74h30m-30 10h24" /><circle cx="78" cy="94" r="4" /></>;
  if (layer === 1) return <><path d="m66 46 25 15v28l-25 15-25-15V61zM51 67l15 9 15-9m-15 9v17" /><path d="M66 46v14m25 1-13 8M41 61l13 8" /></>;
  if (layer === 2) return <><rect x="34" y="57" width="64" height="42" rx="7" /><circle cx="51" cy="73" r="6" /><path d="M43 88c1-7 15-7 16 0m9-17h19m-19 10h14" /></>;
  return <><rect x="42" y="55" width="48" height="48" rx="12" /><path d="m54 78 9 9 15-18" /></>;
}

function Scene({ index, step }: { index: number; step: Step }) {
  const reduced = useReducedMotion();
  const fill = useId();
  return <div className="journey-scene-content">
    <div className="journey-graphic" data-stage={index}>
      <svg viewBox="0 0 584 234" fill="none" aria-hidden="true">
        <defs><linearGradient id={fill} x1="0" y1="0" x2="1" y2="1" gradientUnits="objectBoundingBox">
          <stop stopColor="#fffdf8" /><stop offset=".6" stopColor="#f7e9db" /><stop offset="1" stopColor="#dcab91" />
        </linearGradient></defs>
        <path className="diagram-grid" d="M0 65h584M0 107h584M0 149h584M0 191h584M0 227h584M74 37v190m145-190v190m145-190v190m145-190v190" />
        <path className="diagram-axis" d="M11 191H568m-5-5 5 5-5 5" />
        {layers.map((label, layer) => <g key={label} transform={`translate(${8 + layer * 145} 24)`}>
          <m.g className="diagram-layer" data-current={layer === index} initial={false}
            animate={{ opacity: layer <= index ? 1 : .58, y: !reduced && layer === index ? -5 : 0 }}
            transition={{ duration: reduced ? 0 : .44, ease }}>
            <circle className="diagram-face" cx="66" cy="78" r="52" fill={layer === index ? `url(#${fill})` : '#fbf7ef'} />
            <g className="diagram-stroke"><LayerMark layer={layer} /></g>
            <text className="diagram-tag" x="66" y="153" textAnchor="middle">{label}</text>
          </m.g>
          <circle className="diagram-pin" data-current={layer === index} cx="66" cy="167" r="3.6" />
        </g>)}
      </svg>
    </div>
    <div className="journey-caption">
      <AnimatePresence initial={false} mode="popLayout">
        <m.div key={index} initial={reduced ? false : { opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }}
          exit={reduced ? undefined : { opacity: 0 }} transition={{ duration: reduced ? 0 : .22, ease }}>
          <p className="journey-scene-title">{step.label}</p>
          <p className="journey-scene-note">{step.boundary}</p>
        </m.div>
      </AnimatePresence>
    </div>
  </div>;
}

export function ProofJourney({ steps }: { steps: readonly Step[] }) {
  const track = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  const [manual, setManual] = useState(false);
  const [desktop, setDesktop] = useState(false);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: track, offset: ['start 0.58', 'end 0.58'] });
  const stepAt = (progress: number) => Math.max(0, Math.min(steps.length - 1, Math.floor(progress * steps.length)));

  useEffect(() => {
    setReady(true);
    const media = window.matchMedia(wide);
    const sync = () => setDesktop(media.matches);
    sync();
    media.addEventListener('change', sync);
    return () => media.removeEventListener('change', sync);
  }, []);

  useMotionValueEvent(scrollYProgress, 'change', (progress) => {
    if (!manual && desktop && !reduced) setActive(stepAt(progress));
  });

  return <LayoutGroup id="proof-journey">
    <div className="journey" ref={track} data-active={active} data-enhanced={ready} data-selection={manual ? 'manual' : 'scroll'}>
      <ol className="journey-steps">
        {steps.map((step, index) => <li key={step.title} data-current={index === active}>
          <p className="home-label">Step {String(index + 1).padStart(2, '0')}</p>
          <h3>{step.title}</h3>
          <p>{step.detail}</p>
          <button type="button" className="editorial-control journey-control" disabled={!ready}
            aria-pressed={index === active} onClick={() => { setManual(true); setActive(index); }}>
            {index === active ? 'Showing diagram' : 'Show diagram'}<span className="visually-hidden"> for step {index + 1}</span>
            {index === active && <m.span className="editorial-marker" layoutId={reduced ? undefined : 'journey-indicator'} />}
          </button>
          <div className="journey-inline" aria-hidden="true">
            {index === active && <Scene index={index} step={step} />}
          </div>
        </li>)}
      </ol>
      <div className="journey-aside">
        <div className="journey-stage" aria-hidden="true" data-chapter-beat="surface">
          <div className="journey-stage-label"><span>Proof journey</span><span>0{active + 1} / 0{steps.length}</span></div>
          <div className="journey-progress">
            <m.div style={desktop && !reduced && !manual ? { scaleX: scrollYProgress } : { scaleX: (active + 1) / steps.length }} />
          </div>
          <Scene index={active} step={steps[active]} />
        </div>
        <button type="button" className="editorial-control journey-follow" hidden={!desktop || !manual || !!reduced}
          onClick={() => { setManual(false); setActive(stepAt(scrollYProgress.get())); }}>Follow scroll</button>
      </div>
    </div>
  </LayoutGroup>;
}
