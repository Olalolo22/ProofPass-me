// ProofPass on ME: a small SDK for apps.
//
// Reading needs no wallet. Writing (issue a Pass, deposit, withdraw) goes through
// Keplr or Leap. Works in the browser and in Node 20+.
//
//   import { ProofPass } from "@proofpass/me";
//   const pp = await ProofPass.connect();                       // ME Hub testnet defaults
//   const r  = await pp.isEligible("me1...", 1);                // the one call apps make
//   const w  = await pp.withWallet(window.keplr);               // ask the user's wallet
//   await w.issuePass(JSON.parse(await file.text()));           // me_proof.json from the prover

import { CosmWasmClient, SigningCosmWasmClient } from "@cosmjs/cosmwasm-stargate";
import { GasPrice } from "@cosmjs/stargate";

// ---------- network ----------

/** ME Hub testnet, with the contracts recorded in run-records/mechain_400-1.json. */
export const ME_TESTNET = Object.freeze({
  chainId: "mechain_400-1",
  chainName: "ME Hub testnet",
  rpc: "https://beta-hub-26657.explorer-testnet.me",
  rest: "https://beta-hub-1317.explorer-testnet.me",
  explorer: "https://www.explorer-testnet.me",
  gasPrice: "0.1umec",
  denom: "umec",
  decimals: 8,
  registry: "me13hghx9yws08vu02vxum2g5mq9xlrs4ywc5jawcrp0tejpqcepm8shk56x0",
  vault: "me10pa0ap84rzkajdd3e3fw0rc5khenhllkvc6kzxd9c3tjzytn0hgs8fu9rd",
  policies: Object.freeze([
    Object.freeze({ id: 1, name: "Accredited investor" }),
    Object.freeze({ id: 2, name: "Licensed pharmacist (testnet mock board)" }),
  ]),
});

/** Settings for Keplr/Leap's experimentalSuggestChain, since ME Hub isn't built in. */
export function chainInfo(net = ME_TESTNET) {
  const coin = { coinDenom: "MEC", coinMinimalDenom: net.denom, coinDecimals: net.decimals };
  return {
    chainId: net.chainId,
    chainName: net.chainName,
    rpc: net.rpc,
    rest: net.rest,
    bip44: { coinType: 118 },
    bech32Config: {
      bech32PrefixAccAddr: "me", bech32PrefixAccPub: "mepub",
      bech32PrefixValAddr: "mevaloper", bech32PrefixValPub: "mevaloperpub",
      bech32PrefixConsAddr: "mevalcons", bech32PrefixConsPub: "mevalconspub",
    },
    currencies: [coin],
    feeCurrencies: [{ ...coin, gasPriceStep: { low: 0.1, average: 0.1, high: 0.2 } }],
    stakeCurrency: coin,
    features: ["cosmwasm"],
  };
}

// ---------- small helpers (no network) ----------

/** True for an ME Hub account address (me1...). */
export const isMeAddress = (a) => /^me1[02-9ac-hj-np-z]{38,58}$/.test(String(a ?? ""));

/** "1.5" MEC -> "150000000" umec, without floating point. Returns null for bad or zero input. */
export function toBase(mec, decimals = ME_TESTNET.decimals) {
  const s = String(mec ?? "").trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const [w, f = ""] = s.split(".");
  if (f.length > decimals) return null;
  const v = BigInt(w) * 10n ** BigInt(decimals) + BigInt((f + "0".repeat(decimals)).slice(0, decimals));
  return v > 0n ? v.toString() : null;
}

/** "150000000" umec -> "1.5" (a string, no unit). */
export function fromBase(umec, decimals = ME_TESTNET.decimals) {
  const v = BigInt(umec ?? 0);
  const d = 10n ** BigInt(decimals);
  const f = (v % d).toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${v / d}${f ? "." + f : ""}`;
}

/** Turns a long chain error into the contract's own sentence, or a plain one. */
export function cleanError(e) {
  let m = String(e?.message ?? e);
  const hit = m.match(/execute wasm contract failed[^:]*:\s*(.*)$/s) || m.match(/message index: \d+:\s*(.*)$/s);
  if (hit) m = hit[1];
  m = m.replace(/: execute wasm contract failed.*$/s, "").replace(/\[CosmWasm.*$/s, "").trim();
  if (/Request rejected|rejected by user/i.test(m)) return "You cancelled in the wallet.";
  if (/insufficient funds/i.test(m)) return "Not enough MEC in this wallet for that (plus the fee).";
  if (/does not exist on chain/i.test(m)) return "This wallet has never been used on ME Hub. Get some testnet MEC first.";
  return m;
}

/** What the user should do next for a reason the contracts give, or null. */
export function nextStep(reason) {
  const r = String(reason ?? "");
  if (/has no ME ID/i.test(r)) return "Get an ME ID for this address (testnet: the faucet page's 'Testnet ME ID' tab).";
  if (/KYC level/i.test(r)) return "Finish advanced verification for this ME ID.";
  if (/is not active/i.test(r)) return "This ME ID is suspended or inactive, so its Passes don't work.";
  if (/no Pass/i.test(r)) return "Make a proof from your signed document, then get your Pass.";
  if (/expired/i.test(r)) return "This Pass has expired. Make a new proof from a newer document.";
  if (/revoked/i.test(r)) return "This Pass was revoked.";
  return null;
}

const b64ToBytes = (b) =>
  typeof atob === "function"
    ? Uint8Array.from(atob(b), (c) => c.charCodeAt(0))
    : new Uint8Array(Buffer.from(b, "base64"));
const toHex = (u8) => [...u8].map((x) => x.toString(16).padStart(2, "0")).join("");

/**
 * Checks a me_proof.json before anything is signed. Throws a plain-English Error if
 * it can't work for `address`. Returns what the proof says, so the UI can show it.
 * Nothing here reveals the document: the file only holds the proof and its public values.
 */
export async function checkProofFile(json, address) {
  const msg = json?.issue_pass_msg?.issue_pass;
  if (!msg?.proof || !msg?.public_values) throw new Error("This isn't a me_proof.json from the ProofPass prover.");
  if (json.me_address && json.me_address !== address)
    throw new Error(`This proof was made for ${json.me_address}, not ${address}. Make it again with this address.`);
  const pv = b64ToBytes(msg.public_values);
  if (pv.length !== 108) throw new Error("The proof's public values have the wrong length.");
  const want = new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(address)));
  if (toHex(pv.slice(0, 32)) !== toHex(want)) throw new Error("This proof is bound to a different wallet.");
  const dv = new DataView(pv.buffer, pv.byteOffset, pv.byteLength);
  return {
    policyId: dv.getUint32(32, true),
    issuerHash: "0x" + toHex(pv.slice(36, 68)),
    nullifier: "0x" + toHex(pv.slice(68, 100)),
    signedAt: new Date(Number(dv.getBigUint64(100, true)) * 1000),
  };
}

const secsToDate = (s) => (s == null ? null : new Date(Number(s) * 1000));

// ---------- the client ----------

export class ProofPass {
  /** Read-only client. Pass overrides (e.g. other contract addresses) in `net`. */
  static async connect(net = {}) {
    const cfg = { ...ME_TESTNET, ...net };
    if (!cfg.registry) throw new Error("No registry address set.");
    return new ProofPass(cfg, await CosmWasmClient.connect(cfg.rpc));
  }

  constructor(cfg, reader) {
    this.net = cfg;
    this.reader = reader;
  }

  policyName(id) {
    return this.net.policies.find((p) => p.id === Number(id))?.name ?? `Policy ${id}`;
  }

  txLink(hash) {
    return `${this.net.explorer}/tx/${hash}`;
  }

  #q(contract, msg) {
    return this.reader.queryContractSmart(contract, msg);
  }

  /**
   * The one call apps make: may this address use something gated by `policyId`, right now?
   * Re-checks the ME ID every time, so a suspended ME ID fails straight away.
   * -> { eligible, meId, expiresAt: Date|null, reason: string|null, nextStep: string|null }
   */
  async isEligible(address, policyId) {
    const r = await this.#q(this.net.registry, { is_eligible: { address, policy_id: Number(policyId) } });
    return {
      eligible: !!r.eligible,
      meId: r.did ?? null,
      expiresAt: secsToDate(r.expires_at),
      reason: r.reason ?? null,
      nextStep: r.eligible ? null : nextStep(r.reason),
    };
  }

  /** The Pass stored for an ME ID and policy, or null. */
  async getPass(meId, policyId) {
    const p = await this.#q(this.net.registry, { pass: { did: String(meId), policy_id: Number(policyId) } });
    if (!p) return null;
    return {
      meId: p.did,
      policyId: p.policy_id,
      policyName: this.policyName(p.policy_id),
      issuedAt: secsToDate(p.issued_at),
      expiresAt: secsToDate(p.expires_at),
      revoked: !!p.revoked,
    };
  }

  /**
   * Everything a "your Pass" screen needs for one address and policy.
   * -> { eligible, meId, reason, nextStep, pass: {...}|null }
   */
  async passStatus(address, policyId) {
    const e = await this.isEligible(address, policyId);
    const pass = e.meId ? await this.getPass(e.meId, policyId) : null;
    return { ...e, pass };
  }

  /** Registry settings: { admin, programVkeyHash, minKycLevel }. */
  async registryConfig() {
    const c = await this.#q(this.net.registry, { config: {} });
    return { admin: c.admin, programVkeyHash: c.program_vkey_hash, minKycLevel: c.min_kyc_level };
  }

  /** A policy's settings, or null: { policyId, active, validityDays }. */
  async policy(policyId) {
    const p = await this.#q(this.net.registry, { policy: { policy_id: Number(policyId) } });
    return p ? { policyId: p.policy_id, active: !!p.active, validityDays: Math.round(Number(p.validity_secs) / 86400) } : null;
  }

  /** True once a document's nullifier has been used for a Pass (one Pass per document). */
  async isDocumentUsed(nullifierHex) {
    const r = await this.#q(this.net.registry, { is_nullifier_used: { nullifier: nullifierHex } });
    return typeof r === "boolean" ? r : !!(r?.used ?? r?.is_used);
  }

  /**
   * The gated fund, for one address (address optional).
   * -> { name, policyId, policyName, totalDeposits, balance, canDeposit, reason, nextStep }  (amounts in MEC)
   */
  async fundStatus(address, vault = this.net.vault) {
    const c = await this.#q(vault, { config: {} });
    const out = {
      name: c.name,
      policyId: c.policy_id,
      policyName: this.policyName(c.policy_id),
      totalDeposits: fromBase(c.total_deposits, this.net.decimals),
      balance: null,
      canDeposit: false,
      reason: null,
      nextStep: null,
    };
    if (address) {
      const [b, can] = await Promise.all([
        this.#q(vault, { balance: { address } }),
        this.#q(vault, { can_deposit: { address } }),
      ]);
      out.balance = fromBase(b.balance, this.net.decimals);
      out.canDeposit = !!can.allowed;
      out.reason = can.reason ?? null;
      out.nextStep = can.allowed ? null : nextStep(can.reason);
    }
    return out;
  }

  /** The MEC balance of an address, as a string like "3.5". */
  async mecBalance(address) {
    const c = await this.reader.getBalance(address, this.net.denom);
    return fromBase(c.amount, this.net.decimals);
  }

  /**
   * Ask the user's wallet (window.keplr or window.leap) to connect.
   * Returns { address, issuePass, deposit, withdraw }. Each write returns { txHash, link }.
   */
  async withWallet(wallet) {
    if (!wallet) throw new Error("No wallet found. Install Keplr or Leap, or open this page in its in-app browser.");
    const net = this.net;
    await wallet.experimentalSuggestChain(chainInfo(net));
    await wallet.enable(net.chainId);
    const offline = wallet.getOfflineSignerAuto
      ? await wallet.getOfflineSignerAuto(net.chainId)
      : wallet.getOfflineSigner(net.chainId);
    const [acct] = await offline.getAccounts();
    const signer = await SigningCosmWasmClient.connectWithSigner(net.rpc, offline, { gasPrice: GasPrice.fromString(net.gasPrice) });
    const address = acct.address;
    const done = (res) => ({ txHash: res.transactionHash, link: this.txLink(res.transactionHash) });
    const run = async (fn) => {
      try { return done(await fn()); } catch (e) { throw new Error(cleanError(e)); }
    };

    return {
      address,
      /** Send a me_proof.json. Checks it locally first, so a wrong file never reaches the wallet. */
      issuePass: async (proofJson) => {
        await checkProofFile(proofJson, address);
        return run(() => signer.execute(address, net.registry, proofJson.issue_pass_msg, 1.5, "ProofPass: issue Pass"));
      },
      /** Deposit into the gated fund. `mec` like "1" or "0.5". Needs a valid Pass. */
      deposit: async (mec, vault = net.vault) => {
        const amount = toBase(mec, net.decimals);
        if (!amount) throw new Error("Enter an amount in MEC, like 1 or 0.5.");
        return run(() => signer.execute(address, vault, { deposit: {} }, 1.5, "ProofPass: deposit", [{ denom: net.denom, amount }]));
      },
      /** Withdraw from the gated fund. Always allowed, Pass or not. */
      withdraw: async (mec, vault = net.vault) => {
        const amount = toBase(mec, net.decimals);
        if (!amount) throw new Error("Enter an amount in MEC, like 1 or 0.5.");
        return run(() => signer.execute(address, vault, { withdraw: { amount } }, 1.5, "ProofPass: withdraw"));
      },
    };
  }
}

export default ProofPass;
