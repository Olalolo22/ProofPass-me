'use client';

import { useState, type FormEvent } from 'react';

type Adapter = {
  config: { USE_MOCK: boolean };
  DEMO_ADDRESS: string;
  resetDemo(): void;
  sampleProof(policyId: number): unknown;
  proof: { parse(input: unknown): Promise<unknown> };
  gate: {
    openTrustline(args: { address: string }): Promise<unknown>;
    verifyAndAuthorize(args: { address: string; proof: unknown }): Promise<unknown>;
    getPassStatus(address: string, policyId: number): Promise<{ authorized: boolean; expiresAt: number | null }>;
  };
  markets: {
    isUnlocked(marketId: number, address: string): Promise<{ unlocked: boolean }>;
    deposit(marketId: number, address: string, amount: number): Promise<unknown>;
    getVaultState(marketId: number, address: string): Promise<{ principal: number }>;
    getBalances(address: string): Promise<{ usdc: number }>;
  };
};

const initial = { active: false, expires: null as number | null, unlocked: false, principal: 0, usdc: null as number | null };
const adapterUrl = '/proofpass-api.js';
const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });
const amounts = new Intl.NumberFormat('en', { maximumFractionDigits: 2 });

async function getAdapter(): Promise<Adapter> {
  const adapter: Adapter = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ adapterUrl);
  adapter.config.USE_MOCK = true;
  return adapter;
}

export function Demo() {
  const [state, setState] = useState(initial);
  const [loaded, setLoaded] = useState(false);
  const [amount, setAmount] = useState('100');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('The vault is locked until you activate a sample Investor Pass.');
  const [rejected, setRejected] = useState(false);

  async function run(pending: string, confirmed: string, action: (api: Adapter) => Promise<void>) {
    setBusy(true);
    setRejected(false);
    setMessage(pending);
    try {
      await action(await getAdapter());
      setMessage(confirmed);
    } catch (error) {
      setRejected(true);
      setMessage(error instanceof Error ? error.message : 'The demo action failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  async function refresh(api: Adapter) {
    const address = api.DEMO_ADDRESS;
    const [pass, access, vault, balance] = await Promise.all([
      api.gate.getPassStatus(address, 1), api.markets.isUnlocked(1, address),
      api.markets.getVaultState(1, address), api.markets.getBalances(address),
    ]);
    setState({ active: pass.authorized, expires: pass.expiresAt, unlocked: access.unlocked, principal: vault.principal, usdc: balance.usdc });
  }

  function activate() {
    void run('Checking the sample proof…', 'Sample Pass active. The Treasury vault is unlocked.', async (api) => {
      const address = api.DEMO_ADDRESS;
      const proof = await api.proof.parse(api.sampleProof(1));
      await api.gate.openTrustline({ address });
      await api.gate.verifyAndAuthorize({ address, proof });
      await refresh(api);
    });
  }

  function deposit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !state.unlocked) return;
    const amountToDeposit = Number(amount);
    void run('Simulating the deposit…', `Confirmed: ${amounts.format(amountToDeposit)} demo USDC deposited.`, async (api) => {
      await api.markets.deposit(1, api.DEMO_ADDRESS, amountToDeposit);
      await refresh(api);
    });
  }

  function reset() {
    void run('Resetting the demo…', 'Demo reset. The vault is locked.', async (api) => {
      api.resetDemo();
      setLoaded(false);
      setAmount('100');
      setState(initial);
    });
  }

  return <>
    <div className="detail-grid">
      <section className="market-card" aria-labelledby="demo-pass-heading">
        <p className="eyebrow">01 / SAMPLE CREDENTIAL</p>
        <h2 id="demo-pass-heading">Investor Pass</h2>
        <strong className="demo-pass">{state.active ? 'Active' : loaded ? 'Ready to verify' : 'Not issued'}</strong>
        <p>{state.expires ? `Sample expiry: ${date.format(state.expires * 1000)} (UTC)` : 'Scope: accredited investor policy only.'}</p>
        <div className="demo-actions">
          <button className="button" disabled={busy || state.active} onClick={loaded ? activate : () => {
            setLoaded(true);
            setRejected(false);
            setMessage('Sample proof loaded. Verify it to activate the Pass.');
          }}>{loaded ? 'Verify sample proof' : 'Load sample proof'}</button>
        </div>
      </section>
      <section className="market-card" aria-labelledby="demo-vault-heading">
        <p className="eyebrow">02 / TESTNET MARKET SIMULATION</p>
        <h2 id="demo-vault-heading">Treasury vault</h2>
        <strong className="demo-pass">{state.unlocked ? 'Unlocked' : 'Locked'}</strong>
        <p>Deposited: {amounts.format(state.principal)} demo USDC</p>
        {state.usdc !== null && <p>Available: {amounts.format(state.usdc)} demo USDC</p>}
        <form className="demo-actions" onSubmit={deposit}>
          <label className="demo-amount">Amount (demo USDC)
            <input type="number" min="0.01" step="0.01" required value={amount} onChange={(event) => setAmount(event.target.value)} disabled={busy || !state.unlocked} />
          </label>
          <button className="button" disabled={busy || !state.unlocked}>Simulate deposit</button>
        </form>
      </section>
    </div>
    <p role="status" className="demo-status"><strong>{rejected ? 'Rejected: ' : ''}</strong>{message}{rejected && ' Review the message and try again.'}</p>
    <div className="demo-actions">
      <button className="button button-secondary" disabled={busy || !loaded} onClick={reset}>Reset demo</button>
      <a className="button button-secondary" href="/docs/trust-model/">What does a Pass prove?</a>
    </div>
  </>;
}
