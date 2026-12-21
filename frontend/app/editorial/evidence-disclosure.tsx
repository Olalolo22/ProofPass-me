'use client';

import { AnimatePresence, useReducedMotion } from 'motion/react';
import * as m from 'motion/react-m';
import { useEffect, useId, useRef, useState } from 'react';

export function EvidenceDisclosure({ question, answer }: { question: string; answer: string }) {
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const native = useRef<HTMLDetailsElement>(null);
  const id = useId();
  const reduced = useReducedMotion();
  useEffect(() => {
    if (native.current?.open) setOpen(true);
    setReady(true);
  }, []);

  if (!ready) return <details className="editorial-disclosure" ref={native}>
    <summary>{question}<span aria-hidden="true" /></summary>
    <p>{answer}</p>
  </details>;

  return <div className="editorial-disclosure" data-open={open}>
    <h3><button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((value) => !value)}>
      {question}<span aria-hidden="true" />
    </button></h3>
    <div id={id} aria-hidden={!open}>
      <AnimatePresence initial={false}>
        {open && <m.div className="disclosure-motion"
          initial={reduced ? false : { height: 0 }}
          animate={{ height: 'auto' }}
          exit={{ height: 0 }}
          transition={{ duration: reduced ? 0 : 0.18 }}
        ><p>{answer}</p></m.div>}
      </AnimatePresence>
    </div>
  </div>;
}
