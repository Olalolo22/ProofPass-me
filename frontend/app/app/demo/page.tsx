import type { Metadata } from 'next';
import { Demo } from './demo';

export const metadata: Metadata = { title: 'Investor Pass demo', robots: { index: false, follow: true } };

export default function DemoPage() {
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <header className="masthead"><nav className="wrap nav" aria-label="Workspace navigation">
      <a className="brand" href="/"><img src="/logo-light.svg" alt="" width="28" height="28" />ProofPass<span>.</span></a>
      <a className="button button-secondary button-small" href="/app">Full console <span aria-hidden="true">↗</span></a>
    </nav></header>
    <main id="main" tabIndex={-1} className="wrap section detail">
      <p className="eyebrow badge"><span className="dot" /> Simulation · no wallet</p>
      <h1>Investor Pass demo</h1>
      <p className="lede">Use a sample proof to unlock a simulated Treasury vault and make a deposit. Nothing is submitted to Stellar.</p>
      <Demo />
    </main>
  </>;
}
