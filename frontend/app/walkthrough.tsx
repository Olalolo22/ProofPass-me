'use client';

import { useState } from 'react';

const steps = [
  { title: 'Start with a signed document', label: 'Signed document', note: 'Private input · stays on your device', body: 'Use a digitally signed credential from an approved issuer, such as an investor attestation or pharmacy license.' },
  { title: 'Generate a proof locally', label: 'Local proof', note: 'Generated on your device · no PDF upload', body: 'The prover checks the signature and policy language on your device. Your original document stays with you.' },
  { title: 'Use your Pass', label: 'Reusable Pass', note: 'Tied to your verified ME ID', body: 'Submit the proof to the registry on ME Network. Apps can then check your eligibility using your ME address.' },
];

export function Walkthrough() {
  const [active, setActive] = useState<number | null>(0);
  return <div className="flow">
    <ol className="flow-steps">
      {steps.map((step, index) => <li key={step.label}>
        <details name="walkthrough" open={index === 0} onToggle={(event) => {
          const open = event.currentTarget.open;
          setActive((current) => open ? index : current === index ? null : current);
        }}>
          <summary><span className="step-number">0{index + 1}</span><span>{step.title}</span><span className="step-indicator" aria-hidden="true" /></summary>
          <p>{step.body}</p>
        </details>
      </li>)}
    </ol>
    <div className="flow-display" aria-hidden="true">
      <p className="home-label">Sample walkthrough</p>
      <p className="stage-title">{active === null ? 'Select a step' : steps[active].label}</p>
      <p className="stage-note">{active === null ? 'No wallet or document required' : steps[active].note}</p>
    </div>
  </div>;
}
