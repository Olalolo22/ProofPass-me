# ProofPass on ME Network

**Prove you're eligible once, from a signed document that never leaves your device, and tie that proof to your verified ME ID.**

This repo brings ProofPass to ME Network for the MetaEarth Hackathon 2026: HARBOR (AI & Trust Infrastructure track).

ProofPass already turns a digitally signed real-world document, such as an accountant's letter confirming someone is an accredited investor, into a reusable on-chain "Pass". Apps and investment vaults can check that Pass in one call without ever seeing the document.

On ME Network, each Pass is tied to a real, verified ME ID rather than a bare wallet. That gives three things a wallet alone can't:

1. **One person, one Pass.** The same signed document can't be used to create Passes for two different ME IDs.
2. **Checked against a verified human.** A Pass can only be issued to an active ME ID at the advanced verification level.
3. **Instant shut-off.** If an ME ID is suspended, every Pass tied to it stops working right away, everywhere.

## Status (December 21, 2026)

**Demo video (about 3 minutes):** https://youtu.be/e3Ll41GGsuY

**Live on ME testnet** (`mechain_400-1`):

- **Pass registry:** `me13hghx9yws08vu02vxum2g5mq9xlrs4ywc5jawcrp0tejpqcepm8shk56x0`
- **Demo fund:** `me10pa0ap84rzkajdd3e3fw0rc5khenhllkvc6kzxd9c3tjzytn0hgs8fu9rd`
- **Website:** https://proof-pass-me.vercel.app/ (landing page) and https://proof-pass-me.vercel.app/me-demo/ (the ME demo)
- Everything we claim, with a link to check each one: [`docs/EVIDENCE.md`](docs/EVIDENCE.md)
- Every deploy transaction, with explorer links: [`run-records/mechain_400-1.json`](run-records/mechain_400-1.json)

**Two real Passes issued from the demo site with a Keplr wallet**, both tied to the same verified ME ID:

| Pass | Transaction |
|---|---|
| Accredited investor (policy 1), the one that unlocks the demo fund | [EDEC213B…C29E22A](https://www.explorer-testnet.me/tx/EDEC213B9B133FF1A927C9D70E92FACBAEA5DBA7442109F9171ED1A28C29E22A) |
| Licensed pharmacist (policy 2, testnet mock licensing board) | [78BB0CEA…2556F9C7](https://www.explorer-testnet.me/tx/78BB0CEAF46AA68BE9EE55684D49CFCE8277FE9ECC38C8ED62546CE92556F9C7) |

What we have checked against the real chain:

- **ME ID check works.** The registry reads the ME ID straight from ME Hub. For an address with only real-person verification it answered "KYC level 1, need 2"; after advanced verification the same address shows as verified.
- **Real proofs, made for a real ME address.** Four proofs (one accredited-investor letter, three mock pharmacist licences). Each one matches the program key the registry was deployed with, and two of them became the Passes above.
- **The fund follows the Pass.** The demo fund only takes deposits from an ME ID holding a valid Accredited investor Pass, and withdrawals always work.

## Try it in two minutes

1. Open https://proof-pass-me.vercel.app/me-demo/
2. Without a wallet, look up `me1llkcz5hrhzkpcn3n2wpawjcg26h5j5843qv4wt`. You'll see its verified ME ID, its Pass, and whether the fund is open to it.
3. Look up any other `me1…` address to see how the page explains why it doesn't qualify.
4. With Keplr or Leap you can connect your own address. Getting your own Pass needs a proof made by the prover (see `prover/README.md`) for an approved test document.

## Run it yourself

```bash
git clone --recurse-submodules https://github.com/Olalolo22/ProofPass-me
cd ProofPass-me

# Website and ME demo (Node.js 22 or newer)
cd frontend && npm ci && npm run dev    # then open http://localhost:3000/me-demo/

# Contract tests (Rust)
cd .. && cargo test

# SDK tests (9 offline tests)
cd sdk && npm ci && npm test
```

Build the deployable contracts with `scripts/build.sh`, and deploy or use them from the command line with `scripts/me.mjs`.

## How long proving takes

Measured on December 20, 2026:

| Where | Time per proof |
|---|---|
| Rented cloud machine, 32 CPU cores, no GPU | about 9 to 13 minutes (555 to 771 seconds) |
| Final step that makes the proof small enough for the chain | 12 to 15 seconds of that |
| Cost per proof on that machine | under $1 |

The proof needs about 40 GB of memory or more, so most laptops can't make one yet, and phones can't. A strong desktop can. Until then, [`prover/modal_prove.py`](prover/modal_prove.py) makes a proof on a rented machine with one command. **Use it only with sample or test documents**, because the document is uploaded to that machine.

## Where this goes next

- **The user chooses where the proof is made.** The registry only checks the proof, so it doesn't matter which machine made it. The most private option is the user's own computer. Next comes a computer of theirs paired with their phone. After that, an optional private cloud machine (a TEE) that hides the document even from its owner, clearly labelled and paid for by the app, not the user.
- **Phone proving** once proving systems and phones get there. A smaller check that proves only the document's signature is the first candidate.
- **Inside ME Pass.** We applied for ME Pass Open Platform developer access on December 20, 2026 (pending review), the first step to offering ProofPass as a Mini App.

## How this repo is laid out

- **`proofpass-core/`**: the existing ProofPass project, pulled in at a fixed version instead of copied. It reads the signed document and creates the proof.
- **`contracts/`**: the ME Network contracts (Pass registry keyed by ME ID, plus a demo gated vault).
- **`app/`**: the shared demo source for GitHub Pages and the `/me-demo/` route.
- **`frontend/`**: the HARBOR landing and Vercel build. See the [frontend deployment guide](frontend/README.md).
- **`prover/`**: makes a proof for an ME address, on your own machine or a rented one.
- **`scripts/`**: deploy and use the contracts from the command line.
- **`sdk/`**: a small JavaScript client apps can use: the eligibility check, Pass status, and wallet actions.
- **`docs/INTEGRATION.md`**: how an app talks to the contracts (the one eligibility call and the rest).
- **`run-records/`**: contract addresses, transaction hashes and explorer links from ME testnet.

## Team

Team ProofPass: Jay (captain) and Muhammed Suleiman.
