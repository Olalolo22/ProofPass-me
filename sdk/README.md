# ProofPass on ME: SDK

One small JavaScript file that lets any web app or Node service use ProofPass on ME Network. Reading needs no wallet. Writing goes through the user's Keplr or Leap wallet.

It talks straight to the two contracts on ME Hub, so there is no ProofPass server in between:

- **Pass registry** (the Pass contract): issues Passes and answers "is this address eligible?"
- **Demo fund** (the gate contract): only accepts deposits from addresses with a valid Pass.

## Install

```bash
npm install ./sdk        # from this repo, until it's published
```

```js
import { ProofPass } from "@proofpass/me";
```

It defaults to ME Hub testnet and the deployed contracts. To point it somewhere else: `ProofPass.connect({ registry: "me1…", vault: "me1…", rpc: "…" })`.

## The one call apps make

```js
const pp = await ProofPass.connect();
const r = await pp.isEligible("me1…", 1);   // policy 1 = accredited investor
// { eligible: true, meId: "2612209426325", expiresAt: Date, reason: null, nextStep: null }
```

If the answer is no, `reason` is the contract's own words (for example "no Pass for this ME ID") and `nextStep` says what the user can do about it, ready to show on screen.

## Everything else

| Call | What it gives you |
|---|---|
| `pp.passStatus(address, policyId)` | Everything a "your Pass" screen needs: eligible, ME ID, reason, next step, and the Pass (dates, revoked) |
| `pp.getPass(meId, policyId)` | One Pass, or `null` |
| `pp.fundStatus(address)` | The fund's name, total, this address's deposit, and whether it may deposit (with the reason) |
| `pp.policy(policyId)` | Whether a policy is on, and how many days its Passes last |
| `pp.registryConfig()` | Admin, the proving program's key, the verification level required |
| `pp.isDocumentUsed(nullifier)` | Whether a document has already given a Pass |
| `pp.mecBalance(address)` | The wallet's MEC, for fees |
| `checkProofFile(json, address)` | Checks a `me_proof.json` locally before anything is signed, and returns its policy and signing date |

## With the user's wallet

```js
const w = await pp.withWallet(window.keplr);        // or window.leap
w.address;                                          // "me1…"

const file = JSON.parse(await picked.text());       // me_proof.json from the prover
await w.issuePass(file);                            // → { txHash, link }
await w.deposit("1");                               // MEC, as a string
await w.withdraw("0.5");                            // always allowed
```

`issuePass` checks the file first, so a proof made for another address never reaches the wallet. Errors come back as plain sentences, such as "You cancelled in the wallet." or "this document has already been used to issue a Pass".

## What it never does

- It never touches the signed document. Only `me_proof.json` passes through, and that holds no document content.
- It never asks for recovery words. Signing stays in the wallet.

## Tests

```bash
cd sdk && npm install && npm test
```

The tests run offline against a stand-in for the chain that answers the way the contracts do.
