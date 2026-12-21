import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { demoFund, deploymentRecord, evidence, harborDisclosure, journey, meGuide, questions, resources } from './editorial-content';
import { ChapterReveal } from './editorial/chapter-reveal';
import { EditorialMotion } from './editorial/editorial-motion';
import { EvidenceDisclosure } from './editorial/evidence-disclosure';
import { ProofJourney } from './editorial/proof-journey';
import { HeroCopy } from './hero-copy';
import { meDemoLabel, meDemoUrl, meRepositoryUrl } from './me-project';
import { SiteNav } from './site-nav';
import './home.css';
import './editorial.css';

const manrope = localFont({
  src: '../node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2',
  variable: '--proofpass-manrope',
  weight: '200 800',
  display: 'optional',
});

const title = 'ProofPass on ME Network';
const description = 'Prove you qualify without handing over the document. A signed credential becomes a reusable Pass tied to your verified ME ID. Built for HARBOR 2026.';

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: '/' },
  openGraph: { title, description, siteName: 'ProofPass', type: 'website' },
  twitter: { card: 'summary', title, description },
};
export const viewport: Viewport = { themeColor: '#f5f1e8' };

const [whitepaper, ...supportingResources] = resources;

function ChapterTitle({ id, label, children }: { id: string; label: string; children: string }) {
  return <div className="chapter-title">
    <p className="home-label">{label}</p>
    <h2 id={id} data-chapter-beat="title">{children}</h2>
  </div>;
}

function ArrowLink({ href, children }: { href: string; children: string }) {
  return <a className="home-text-link" href={href}>
    {children}<span aria-hidden="true">{href.startsWith('https:') ? '↗' : '→'}</span>
  </a>;
}

function PassSpecimen() {
  return <div className="hero-visual-field">
    <div className="home-media-slot" aria-hidden="true" />
    <figure className="pass-specimen">
      <figcaption><span>ProofPass on ME</span><span>Illustrative record</span></figcaption>
      <div className="pass-specimen-paper">
        <div className="specimen-top"><img src="/logo.svg" width="32" height="32" alt="" /><span>ME testnet</span></div>
        <p className="specimen-id">01 / Eligibility credential</p>
        <p className="specimen-title">Accredited<br />Investor Pass</p>
        <dl>
          <div><dt>Bound to</dt><dd>Verified ME ID</dd></div>
          <div><dt>Evidence</dt><dd>Proof, not PDF</dd></div>
        </dl>
      </div>
      <p className="specimen-foot"><span>Policy-scoped</span><span>No live identity data</span></p>
    </figure>
  </div>;
}

export default function Home() {
  return <div className={`public-home ${manrope.variable}`}>
    <a className="skip" href="#main">Skip to content</a>
    <SiteNav home />
    <EditorialMotion><main id="main" tabIndex={-1}>
      <ChapterReveal />
      <section className="home-hero" aria-labelledby="hero-title">
        <div className="wrap home-hero-grid">
          <div className="home-opening">
            <HeroCopy />
            <dl className="home-metrics-grid">
              <div><dt>Document</dt><dd>Stays local</dd></div>
              <div><dt>Pass tied to</dt><dd>ME ID</dd></div>
              <div><dt>Eligibility</dt><dd>Live check</dd></div>
            </dl>
            <p className="home-network"><span className="dot" /> Built for HARBOR 2026 <span aria-hidden="true">/</span> ME testnet</p>
          </div>
          <PassSpecimen />
        </div>
      </section>

      <section className="wrap problem-spread" id="problem-overview" tabIndex={-1} aria-labelledby="difference-title">
        <div>
          <ChapterTitle id="difference-title" label="01 / The paperwork problem">Money moves. Paperwork doesn’t.</ChapterTitle>
          <p className="editorial-copy">A new app often means sending the same PDF and waiting for someone to check it again. Each handoff leaves another copy of a document you meant to keep private.</p>
        </div>
        <div className="editorial-comparison" data-chapter-beat="surface">
          <article>
            <p className="home-label">Self-report</p>
            <h3>“I qualify.”</h3>
            <p className="editorial-copy">A checkbox gives an app your word.</p>
          </article>
          <article>
            <p className="home-label">Signed evidence</p>
            <h3>“Here’s what the issuer signed.”</h3>
            <p className="editorial-copy">ProofPass checks what the issuer signed. The app checks eligibility without the PDF.</p>
          </article>
        </div>
      </section>

      <section className="journey-spread" id="how" tabIndex={-1} aria-labelledby="how-title">
        <div className="wrap">
          <div className="journey-intro">
            <div>
              <ChapterTitle id="how-title" label="02 / The proof flow">Share the proof. Keep the PDF.</ChapterTitle>
              <p className="editorial-copy">One signed document becomes a Pass that apps can check for the same policy.</p>
            </div>
            <p className="journey-disclaimer">Illustrative walkthrough. No files or transactions.</p>
          </div>
          <ProofJourney steps={journey} />
        </div>
      </section>

      <section className="trust-spread" id="trust" tabIndex={-1} aria-labelledby="trust-title">
        <div className="wrap trust-register" id="why">
          <div>
            <ChapterTitle id="trust-title" label="03 / Privacy and trust">Private by design. Not anonymous.</ChapterTitle>
            <p className="editorial-copy">A signature tells you who signed a statement, not whether it’s true. A Pass can expire or be revoked. A suspended ME ID fails the eligibility check.</p>
            <ArrowLink href={harborDisclosure}>Read the trust boundaries</ArrowLink>
          </div>
          <dl data-chapter-beat="surface">
            <div><dt><span aria-hidden="true">01</span>On your device</dt><dd>The signed PDF stays with you. The prover checks what the issuer signed.</dd></div>
            <div><dt><span aria-hidden="true">02</span>On ME Network</dt><dd>The registry checks the proof and ME ID, then records a Pass for that policy.</dd></div>
            <div><dt><span aria-hidden="true">03</span>In the app</dt><dd>The app checks whether your ME address qualifies now. It doesn’t see the PDF.</dd></div>
          </dl>
        </div>
      </section>

      <section className="applications-spread" id="vision" tabIndex={-1} aria-labelledby="market-title">
        <article className="fund-feature">
          <div className="wrap fund-layout">
            <div className="fund-story">
              <ChapterTitle id="market-title" label="04 / HARBOR · ME testnet">Gate the deposit. Not the withdrawal.</ChapterTitle>
              <p className="editorial-copy">The ME demo fund puts a Pass to work. It uses test assets, not real money.</p>
            </div>
            <div className="fund-access" data-chapter-beat="surface">
              <p className="home-label">ME demo fund / Access rules</p>
              <dl className="fund-rules">
                <div><dt>Deposit</dt><dd>{demoFund.rule}</dd></div>
                <div><dt>Withdraw principal</dt><dd>{demoFund.withdrawal}</dd></div>
              </dl>
              <a className="button" href={demoFund.href}>{meDemoLabel}<span aria-hidden="true">→</span></a>
            </div>
          </div>
        </article>
        <p className="wrap stellar-note">ProofPass started on Stellar testnet. <a href="https://proof-pass-roan.vercel.app/">See the original Stellar site</a>.</p>
      </section>

      <section className="harbor-spread" id="harbor" tabIndex={-1} aria-labelledby="harbor-title">
        <div className="wrap harbor-feature">
          <div className="harbor-intro">
            <ChapterTitle id="harbor-title" label="05 / HARBOR 2026">Same proving core. A Pass built for ME.</ChapterTitle>
            <p className="editorial-copy">HARBOR added proof verification on ME, address binding, eligibility checks and a testnet fund. The local proving and signed-document tools came from the original ProofPass.</p>
            <ArrowLink href={harborDisclosure}>See what HARBOR built and reused</ArrowLink>
          </div>
          <div className="developer-panel" id="builders" tabIndex={-1} data-chapter-beat="surface">
            <p className="home-label">For developers</p>
            <h3>Ask about eligibility, not the document.</h3>
            <dl>
              <div><dt>Request</dt><dd>ME Hub address and policy.</dd></div>
              <div><dt>Result</dt><dd>Eligible or not, based on current Pass and ME ID status.</dd></div>
            </dl>
            <ArrowLink href={meGuide}>Read the ME demo guide</ArrowLink>
          </div>
        </div>
        <section className="wrap evidence-spread" id="evidence" tabIndex={-1} aria-labelledby="evidence-title">
          <div className="register-intro">
            <div><p className="home-label">Deployment register</p><h3 id="evidence-title">Follow the testnet record.</h3></div>
            <p className="editorial-copy">A record of what ran on testnet, not a claim of mainnet readiness.</p>
          </div>
          <table className="evidence-table">
            <caption>ME deployments recorded <time dateTime="2026-12-20">December 20, 2026</time></caption>
            <thead><tr><th scope="col">Component</th><th scope="col">Scope</th><th scope="col">What the source shows</th></tr></thead>
            <tbody>{evidence.map((item) => <tr key={item.name}>
              <th scope="row"><ArrowLink href={item.href}>{item.name}</ArrowLink></th><td>{item.environment}</td><td>{item.detail}</td>
            </tr>)}</tbody>
          </table>
          <ArrowLink href={deploymentRecord}>Read the dated ME testnet record</ArrowLink>
        </section>
      </section>

      <section className="faq-spread" id="faq" tabIndex={-1} aria-labelledby="faq-title">
        <div className="wrap faq-layout">
          <ChapterTitle id="faq-title" label="Frequently asked">Questions about the Pass.</ChapterTitle>
          <div className="faq-list">{questions.map((entry) => <EvidenceDisclosure key={entry.question} {...entry} />)}</div>
        </div>
      </section>

      <section className="research-spread" id="research" tabIndex={-1} aria-labelledby="research-title">
        <div className="wrap">
          <ChapterTitle id="research-title" label="Research and resources">Read the work behind ProofPass.</ChapterTitle>
          <div className="research-layout">
            <article className="whitepaper-feature" data-chapter-beat="surface">
              <p className="home-label">{whitepaper.type}</p>
              <h3>{whitepaper.title}</h3>
              <p className="editorial-copy">{whitepaper.detail}</p>
              <ArrowLink href={whitepaper.href}>Read the original whitepaper</ArrowLink>
            </article>
            <div className="research-list">{supportingResources.map((item) => <article key={item.title}>
              <p className="home-label">{item.type}</p>
              <h3><ArrowLink href={item.href}>{item.title}</ArrowLink></h3>
              <p className="editorial-copy">{item.detail}</p>
            </article>)}</div>
          </div>
          <div className="editorial-next" id="cta" tabIndex={-1} data-chapter-beat="detail">
            <div>
              <p className="home-label">ME testnet demo</p>
              <h3>Prove it. Keep the document.</h3>
              <p className="editorial-copy">Check a public ME address without connecting a wallet.</p>
              <a className="button" href={meDemoUrl}>{meDemoLabel}<span aria-hidden="true">→</span></a>
            </div>
            <dl>
              <div><dt>Builders</dt><dd><ArrowLink href={meGuide}>Read the ME demo guide</ArrowLink></dd></div>
              <div><dt>Reviewers</dt><dd><ArrowLink href={harborDisclosure}>Open the HARBOR disclosure</ArrowLink></dd></div>
            </dl>
          </div>
        </div>
      </section>
    </main></EditorialMotion>
    <div className="home-footer-band">
      <footer className="wrap footer">
        <div><a className="brand" href="#top"><img src="/logo-light.svg" width="28" height="28" alt="" />ProofPass<span>.</span></a><p>Private documents. Reusable proofs.</p></div>
        <nav aria-label="Footer navigation" className="editorial-footer">
          <div><p className="home-label">Product</p><a href="#how">How it works</a><a href="#vision">Use cases</a><a href="#trust">Trust model</a><a href="#faq">FAQ</a></div>
          <div><p className="home-label">HARBOR</p><a href={meRepositoryUrl}>HARBOR repository</a><a href="#evidence">Evidence</a><a href="#research">Research</a><a href={meGuide}>ME demo guide</a></div>
        </nav>
        <div className="footer-bottom" id="stack"><span><span className="dot" /> ME Network</span><span>MetaEarth Hackathon · HARBOR 2026</span></div>
      </footer>
    </div>
  </div>;
}
