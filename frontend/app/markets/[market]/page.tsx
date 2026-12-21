import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { markets } from '../../markets';
import { SiteNav } from '../../site-nav';

type Props = { params: Promise<{ market: string }> };
const findMarket = (slug: string) => markets.find((market) => market.slug === slug);

export const dynamicParams = false;
export function generateStaticParams() {
  return markets.map(({ slug }) => ({ market: slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const market = findMarket((await params).market);
  if (!market) notFound();
  return { title: market.name, description: market.summary, alternates: { canonical: `/markets/${market.slug}` } };
}

export default async function Market({ params }: Props) {
  const market = findMarket((await params).market);
  if (!market) notFound();
  return <>
    <a className="skip" href="#main">Skip to content</a>
    <SiteNav />
    <main id="main" tabIndex={-1} className="wrap section detail">
      <a className="text-link back-link" href="/#vision">← All markets</a>
      <p className="eyebrow badge"><span className="dot" /> Stellar Testnet</p>
      <h1>{market.name}</h1>
      <p className="lede">{market.summary} This is a testnet demonstration, not a live offering.</p>
      <div className="detail-grid">
        <article className="market-card"><p className="eyebrow">REQUIRED PASS</p><h2>{market.pass}</h2><p>{market.rule}</p></article>
        <article className="market-card"><p className="eyebrow">MARKET RULE</p><h2>Checked at the gate</h2><p>{market.action}</p></article>
      </div>
      <div className="actions">
        <a className="button" href="/app#markets">Open market console <span aria-hidden="true">↗</span></a>
        <a className="button button-secondary" href="/docs/trust-model/">Read the trust model</a>
      </div>
    </main>
  </>;
}
