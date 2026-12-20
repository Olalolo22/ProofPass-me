# Wiring a UI to ProofPass on ME

Everything a front end needs to talk to the live contracts on ME Hub testnet. The working reference is `app/app.js` (the GitHub Pages demo): every call below is used there, so copy from it freely.

## 1. Network and addresses

The source of truth is [`run-records/mechain_400-1.json`](../run-records/mechain_400-1.json). Read addresses from it (or its raw GitHub URL) instead of hard-coding them, so a redeploy doesn't break the UI.

| What | Value |
|---|---|
| Chain ID | `mechain_400-1` |
| RPC (CosmJS) | `https://beta-hub-26657.explorer-testnet.me` |
| REST | `https://beta-hub-1317.explorer-testnet.me` |
| Explorer, transaction link | `https://www.explorer-testnet.me/tx/<hash>` |
| Coin | `umec`, 8 decimals (1 MEC = 100,000,000 umec) |
| Gas price | `0.1umec` |
| Address prefix | `me` (addresses start `me1…`), coin type 118 |
| Pass registry | `me13hghx9yws08vu02vxum2g5mq9xlrs4ywc5jawcrp0tejpqcepm8shk56x0` |
| Demo fund (vault) | `me10pa0ap84rzkajdd3e3fw0rc5khenhllkvc6kzxd9c3tjzytn0hgs8fu9rd` |

Policies: `1` = Accredited investor (the fund uses this one), `2` = Licensed pharmacist (testnet mock board). Each Pass lasts 365 days from the date the document was signed. The registry requires ME ID verification level 2 (advanced).

## 2. Libraries and wallet

- Use `@cosmjs/cosmwasm-stargate`: `CosmWasmClient` for reads (no wallet needed) and `SigningCosmWasmClient` for transactions.
- Wallet: Keplr or Leap (desktop extension, or the in-app browser on a phone). ME Pass can't connect to web apps yet.
- ME Hub isn't built into Keplr, so call `experimentalSuggestChain` first. Copy `chainInfo()` from `app/app.js` exactly; it sets the prefixes, coin and gas.

```js
await window.keplr.experimentalSuggestChain(chainInfo());
await window.keplr.enable("mechain_400-1");
const offline = await window.keplr.getOfflineSignerAuto("mechain_400-1");
const [{ address }] = await offline.getAccounts();
const signer = await SigningCosmWasmClient.connectWithSigner(RPC, offline, { gasPrice: GasPrice.fromString("0.1umec") });
const reader = await CosmWasmClient.connect(RPC);
```

## 3. The user flow, and the call behind each screen

1. **Connect wallet** → get the `me1…` address. A read-only "view any address" mode works with no wallet at all (just use `reader`).
2. **ME ID status** → `is_eligible` on the registry (below). Its `did` and `reason` tell you whether the address has an ME ID and whether it's verified enough.
3. **Pass status** → the same `is_eligible` call. If `did` is set, `pass { did, policy_id }` gives the dates.
4. **Get a Pass** → the user runs the prover on their own machine (see `prover/README.md`), which writes `me_proof.json`. The UI lets them pick that file, checks it, and sends `issue_pass`.
5. **Fund** → `can_deposit`, `balance`, `config` on the vault; `deposit` and `withdraw` to move coins.

## 4. Reads (no wallet)

```js
// The one call apps make
await reader.queryContractSmart(REGISTRY, { is_eligible: { address, policy_id: 1 } });
// → { eligible: bool, did: "2612…" | null, expires_at: <unix secs> | null, reason: "…" | null }

await reader.queryContractSmart(REGISTRY, { pass: { did, policy_id: 1 } });
// → null, or { did, policy_id, issued_at, expires_at, revoked }

await reader.queryContractSmart(REGISTRY, { config: {} });
// → { admin, program_vkey_hash, min_kyc_level }

await reader.queryContractSmart(REGISTRY, { policy: { policy_id: 1 } });
// → null, or { policy_id, active, validity_secs }

await reader.queryContractSmart(VAULT, { config: {} });
// → { name, registry, policy_id, denom, total_deposits: "<umec string>" }

await reader.queryContractSmart(VAULT, { balance: { address } });
// → { balance: "<umec string>" }

await reader.queryContractSmart(VAULT, { can_deposit: { address } });
// → { allowed: bool, did, reason }
```

`reason` is already plain English (for example `no Pass for this ME ID`, `Pass has expired`, `ME ID 2612… has KYC level 1, need 2`). Show it to the user as it is.

## 5. Transactions (wallet)

```js
// Issue a Pass: send the message straight from the prover's file
const file = JSON.parse(await pickedFile.text());
await signer.execute(address, REGISTRY, file.issue_pass_msg, 1.5, "ProofPass: issue Pass");

// Deposit (attach the coins; amounts are umec strings, never floats)
await signer.execute(address, VAULT, { deposit: {} }, 1.5, "deposit", [{ denom: "umec", amount: "100000000" }]);

// Withdraw (always allowed, even without a Pass)
await signer.execute(address, VAULT, { withdraw: { amount: "100000000" } }, 1.5, "withdraw");
```

The result has `transactionHash`; link it to the explorer.

### Check the proof file before sending (saves a failed transaction)

`me_proof.json` looks like `{ me_address, issue_pass_msg: { issue_pass: { proof, public_values } } }` (both base64). Copy `checkProof()` from `app/app.js`. It checks:

- `me_address` equals the connected address;
- `public_values` decodes to exactly 108 bytes;
- bytes 0–31 equal `sha256(address string)` (the proof is bound to this wallet);
- bytes 32–35 are the policy ID (little-endian u32) and bytes 100–107 the signing date (little-endian u64, unix seconds), useful to show "Accredited investor, signed 3 Mar 2026" before the user signs.

## 6. Errors the wallet can return

The contract's error text is readable; `cleanError()` in `app/app.js` strips the wrapper so you can show just that part. The ones users will hit:

| Message | What to tell the user |
|---|---|
| `sender me1… has no ME ID` | Get a testnet ME ID on the faucet page's "Testnet ME ID" tab. |
| `ME ID … has KYC level 1, need 2` | Apply for Advanced Verification on the same tab. |
| `proof is bound to a different wallet than the sender` | Make the proof again with this address. |
| `this document has already been used to issue a Pass` | Each document gives one Pass. |
| `document is too old for this policy` | The document was signed more than 365 days ago. |
| `document signer is not an approved issuer for policy N` | This signer isn't accepted for that Pass. |
| `invalid zero-knowledge proof` | The proof file is damaged or from another program version. |
| `account … not found` / insufficient fees | The wallet needs a little MEC for fees (faucet). |
| vault: `not eligible to deposit: …` | Deposits need a valid Pass; the reason says which part is missing. |
| vault: `not enough balance: …` | They asked to withdraw more than they put in. |

## 7. Things not to do

- Don't upload the user's PDF anywhere. The UI only ever handles `me_proof.json`, which contains no document content.
- Don't ask for recovery words. Signing is the wallet's job.
- Don't use floats for MEC amounts; convert with BigInt like `toBase` / `fromBase` in `app/app.js`.
