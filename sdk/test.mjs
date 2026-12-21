// Offline tests: no network. The chain client is replaced by a fake that answers like the contracts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { ProofPass, ME_TESTNET, toBase, fromBase, checkProofFile, cleanError, nextStep, isMeAddress, chainInfo } from "./index.js";

const ADDR = "me1llkcz5hrhzkpcn3n2wpawjcg26h5j5843qv4wt";

function proofFor(address, { policy = 1, signed = 1782516367, length = 108 } = {}) {
  const pv = Buffer.alloc(length);
  createHash("sha256").update(address).digest().copy(pv, 0);
  pv.writeUInt32LE(policy, 32);
  pv.fill(0xab, 36, 68);
  pv.fill(0xcd, 68, 100);
  if (length >= 108) pv.writeBigUInt64LE(BigInt(signed), 100);
  return { me_address: address, issue_pass_msg: { issue_pass: { proof: "AAAA", public_values: pv.toString("base64") } } };
}

test("amounts convert without floating point", () => {
  assert.equal(toBase("1.5"), "150000000");
  assert.equal(toBase("0.00000001"), "1");
  assert.equal(toBase("0"), null);
  assert.equal(toBase("1.000000001"), null);
  assert.equal(toBase("-1"), null);
  assert.equal(fromBase("150000000"), "1.5");
  assert.equal(fromBase("350000000"), "3.5");
  assert.equal(fromBase("0"), "0");
});

test("addresses and chain settings", () => {
  assert.ok(isMeAddress(ADDR));
  assert.ok(!isMeAddress("cosmos1llkcz5hrhzkpcn3n2wpawjcg26h5j5843qv4wt"));
  const c = chainInfo();
  assert.equal(c.chainId, "mechain_400-1");
  assert.equal(c.bech32Config.bech32PrefixAccAddr, "me");
  assert.equal(c.currencies[0].coinDecimals, 8);
});

test("proof file: accepted for its own address, with what it says", async () => {
  const r = await checkProofFile(proofFor(ADDR, { policy: 2 }), ADDR);
  assert.equal(r.policyId, 2);
  assert.equal(r.signedAt.toISOString().slice(0, 10), "2026-06-26");
  assert.equal(r.issuerHash, "0x" + "ab".repeat(32));
  assert.equal(r.nullifier, "0x" + "cd".repeat(32));
});

test("proof file: refused for anything else", async () => {
  const other = "me10pa0ap84rzkajdd3e3fw0rc5khenhllkvc6kzxd9c3tjzytn0hgs8fu9rd";
  await assert.rejects(checkProofFile({}, ADDR), /isn't a me_proof.json/);
  await assert.rejects(checkProofFile(proofFor(other), ADDR), /made for/);
  const bound = proofFor(other); delete bound.me_address;
  await assert.rejects(checkProofFile(bound, ADDR), /different wallet/);
  await assert.rejects(checkProofFile(proofFor(ADDR, { length: 100 }), ADDR), /wrong length/);
});

test("errors and next steps are plain English", () => {
  assert.equal(cleanError(new Error("failed to execute message; message index: 0: this document has already been used to issue a Pass: execute wasm contract failed")), "this document has already been used to issue a Pass");
  assert.equal(cleanError(new Error("Request rejected")), "You cancelled in the wallet.");
  assert.match(nextStep("ME ID 2612209426325 has KYC level 1, need 2"), /advanced verification/);
  assert.match(nextStep("no Pass for this ME ID"), /Make a proof/);
  assert.equal(nextStep(null), null);
});

function fakeReader(answers) {
  const calls = [];
  return {
    calls,
    async queryContractSmart(contract, msg) {
      calls.push([contract, msg]);
      const key = Object.keys(msg)[0];
      if (!(key in answers)) throw new Error(`unexpected query ${key}`);
      return typeof answers[key] === "function" ? answers[key](msg[key], contract) : answers[key];
    },
    async getBalance() { return { denom: "umec", amount: "350000000" }; },
  };
}

test("isEligible / passStatus map the contract's answers", async () => {
  const reader = fakeReader({
    is_eligible: { eligible: true, did: "2612209426325", expires_at: 1814052367, reason: null },
    pass: { did: "2612209426325", policy_id: 1, issued_at: 1797800000, expires_at: 1814052367, revoked: false },
  });
  const pp = new ProofPass({ ...ME_TESTNET }, reader);
  const s = await pp.passStatus(ADDR, 1);
  assert.equal(s.eligible, true);
  assert.equal(s.meId, "2612209426325");
  assert.equal(s.nextStep, null);
  assert.equal(s.pass.policyName, "Accredited investor");
  assert.equal(s.pass.revoked, false);
  assert.ok(s.expiresAt instanceof Date);
  assert.deepEqual(reader.calls[0], [ME_TESTNET.registry, { is_eligible: { address: ADDR, policy_id: 1 } }]);
});

test("not eligible: no Pass lookup without an ME ID, and a next step", async () => {
  const reader = fakeReader({ is_eligible: { eligible: false, did: null, expires_at: null, reason: "sender me1x has no ME ID" } });
  const s = await new ProofPass({ ...ME_TESTNET }, reader).passStatus(ADDR, 1);
  assert.equal(s.eligible, false);
  assert.equal(s.pass, null);
  assert.match(s.nextStep, /Get an ME ID/);
  assert.equal(reader.calls.length, 1);
});

test("fundStatus, policy, config, document check, balance", async () => {
  const reader = fakeReader({
    config: (_, c) => c === ME_TESTNET.vault
      ? { name: "Demo Treasury Fund", registry: ME_TESTNET.registry, policy_id: 1, denom: "umec", total_deposits: "250000000" }
      : { admin: "me1admin", program_vkey_hash: "0x00ab", min_kyc_level: 2 },
    balance: { balance: "100000000" },
    can_deposit: { allowed: false, did: "2612209426325", reason: "no Pass for this ME ID" },
    policy: { policy_id: 1, active: true, validity_secs: 31536000 },
    is_nullifier_used: false,
  });
  const pp = new ProofPass({ ...ME_TESTNET }, reader);
  const f = await pp.fundStatus(ADDR);
  assert.equal(f.totalDeposits, "2.5");
  assert.equal(f.balance, "1");
  assert.equal(f.canDeposit, false);
  assert.match(f.nextStep, /Make a proof/);
  assert.deepEqual(await pp.policy(1), { policyId: 1, active: true, validityDays: 365 });
  assert.equal((await pp.registryConfig()).minKycLevel, 2);
  assert.equal(await pp.isDocumentUsed("0x" + "cd".repeat(32)), false);
  assert.equal(await pp.mecBalance(ADDR), "3.5");
});

test("withWallet: checks the proof before the wallet is asked, and links the tx", async () => {
  const executed = [];
  const pp = new ProofPass({ ...ME_TESTNET }, fakeReader({}));
  // Stand-in for the signing step, so this test needs no network.
  const fakeSigner = { execute: async (...a) => { executed.push(a); return { transactionHash: "ABC" }; } };
  const wallet = {
    experimentalSuggestChain: async () => {}, enable: async () => {},
    getOfflineSignerAuto: async () => ({ getAccounts: async () => [{ address: ADDR }] }),
  };
  const { SigningCosmWasmClient } = await import("@cosmjs/cosmwasm-stargate");
  const real = SigningCosmWasmClient.connectWithSigner;
  SigningCosmWasmClient.connectWithSigner = async () => fakeSigner;
  try {
    const w = await pp.withWallet(wallet);
    assert.equal(w.address, ADDR);
    await assert.rejects(w.issuePass({}), /isn't a me_proof.json/);
    assert.equal(executed.length, 0);
    const r = await w.issuePass(proofFor(ADDR));
    assert.equal(r.link, "https://www.explorer-testnet.me/tx/ABC");
    await w.deposit("0.5");
    assert.deepEqual(executed[1][5], [{ denom: "umec", amount: "50000000" }]);
    await assert.rejects(w.withdraw("abc"), /Enter an amount/);
  } finally {
    SigningCosmWasmClient.connectWithSigner = real;
  }
});
