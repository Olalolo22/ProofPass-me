'use client';

import { animate, inView } from 'motion';
import { useEffect, useRef, useState } from 'react';
import { meDemoLabel, meDemoUrl } from './me-project';

const lead = 'Verifiable eligibility';
const initialPhrase = 'financial markets.';
const finalPhrase = 'ME Network.';
const nextPhrases = ['regulated commerce.', 'apps.', finalPhrase];
const phrases = [initialPhrase, ...nextPhrases];
const initialHold = 1.6;
const phraseHold = 1.25;
const secondsPerLetter = 0.08;
const sequenceDuration = initialHold + phraseHold * (nextPhrases.length - 1) +
  nextPhrases.reduce((duration, phrase) => duration + phrase.length * secondsPerLetter, 0);

function phraseAt(time: number) {
  let remaining = time - initialHold;
  let current = initialPhrase;
  for (const next of nextPhrases) {
    if (remaining < 0) return current;
    const typingDuration = next.length * secondsPerLetter;
    if (remaining < typingDuration) return next.slice(0, Math.floor(remaining / secondsPerLetter));
    remaining -= typingDuration + phraseHold;
    current = next;
  }
  return current;
}

export function HeroCopy() {
  const title = useRef<HTMLHeadingElement>(null);
  const position = useRef(0);
  const [motionAllowed, setMotionAllowed] = useState<boolean | null>(null);
  const [inViewport, setInViewport] = useState(false);
  const [paused, setPaused] = useState(false);
  const [finished, setFinished] = useState(false);
  const [phrase, setPhrase] = useState(initialPhrase);
  const playing = motionAllowed === true && inViewport && !paused && !finished;

  useEffect(() => {
    if (!title.current) return;
    if (!('IntersectionObserver' in window)) {
      setMotionAllowed(false);
      return;
    }
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setMotionAllowed(!preference.matches);
    updatePreference();
    preference.addEventListener('change', updatePreference);
    const disconnect = inView(title.current, () => {
      setInViewport(true);
      return () => setInViewport(false);
    });
    return () => {
      disconnect();
      preference.removeEventListener('change', updatePreference);
    };
  }, []);

  useEffect(() => {
    if (!playing) return;
    const start = position.current;
    const animation = animate(start, sequenceDuration, {
      duration: sequenceDuration - start,
      ease: 'linear',
      onUpdate: (time) => {
        position.current = time;
        setPhrase(phraseAt(time));
      },
      onComplete: () => {
        setPhrase(finalPhrase);
        setFinished(true);
      },
    });
    return () => animation.stop();
  }, [playing]);

  function toggleHeadline() {
    if (finished) {
      position.current = 0;
      setPhrase(initialPhrase);
      setFinished(false);
      setPaused(false);
    } else {
      setPaused((value) => !value);
    }
  }

  return <div className="home-hero-copy" data-headline-playing={playing}>
    <p className="home-hero-eyebrow"><img src="/logo.svg" width="36" height="36" alt="" /><span>ProofPass<small>Credential verification on ME</small></span></p>
    <h1 id="hero-title" ref={title} aria-label={`${lead} for ${finalPhrase}`}>{lead}{' '}
      <span className="home-headline" aria-hidden="true">
        {phrases.map((text) => <span className="home-headline-measure" key={text}>for {text}</span>)}
        <span className="home-headline-type"><span className="home-headline-prefix">for </span>{motionAllowed === false ? finalPhrase : phrase}<span className="home-caret" /></span>
      </span>
    </h1>
    <p className="home-lede" id="problem">Prove you qualify. Keep the document. Turn a signed credential into a reusable Pass tied to your verified ME ID.</p>
    <div className="actions">
      <a className="button" href={meDemoUrl}>{meDemoLabel}<span aria-hidden="true">→</span></a>
      <a className="button button-secondary" href="#how">See how it works</a>
    </div>
    <div className="home-hero-meta">
      <button className="home-motion-toggle" type="button" hidden={!motionAllowed} onClick={toggleHeadline}>
        {finished ? 'Replay headline' : paused ? 'Play headline' : 'Pause headline'}
      </button>
    </div>
  </div>;
}
