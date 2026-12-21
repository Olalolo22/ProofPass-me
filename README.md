# ProofPass on ME Network

**Prove you're eligible once, from a signed document that never leaves your device, and tie that proof to your verified ME ID.**

This repo brings ProofPass to ME Network for the MetaEarth Hackathon 2026: HARBOR (AI & Trust Infrastructure track).

ProofPass already turns a digitally signed real-world document, such as an accountant's letter confirming someone is an accredited investor, into a reusable on-chain "Pass". Apps and investment vaults can check that Pass in one call without ever seeing the document.

On ME Network, each Pass is tied to a real, verified ME ID rather than a bare wallet. That gives three things a wallet alone can't:

1. **One person, one Pass.** The same signed document can't be used to create Passes for two different ME IDs.
2. **Checked against a verified human.** A Pass can only be issued to an active ME ID at the advanced verification level.
3. **Instant shut-off.** If an ME ID is suspended, every Pass tied to it stops working right away, everywhere.

## Status (December 20, 2026)

**Live on ME testnet** (`mechain_400-1`):

- **Pass registry:** `me13hghx9yws08vu02vxum2g5mq9xlrs4ywc5jawcrp0tejpqcepm8shk56x0`
- **Demo fund:** `me10pa0ap84rzkajdd3e3fw0rc5khenhllkvc6kzxd9c3tjzytn0hgs8fu9rd`
- Everything we claim, with a link to check each one: [`docs/EVIDENCE.md`](docs/EVIDENCE.md)
- Every deploy transaction, with explorer links: [`run-records/mechain_400-1.json`](run-records/mechain_400-1.json)
- **Website:** [HARBOR landing](https://proofpass-harbor-2026.vercel.app/) and [ME demo](https://proofpass-harbor-2026.vercel.app/me-demo/) (look up any `me1…` address without a wallet). The [standalone GitHub Pages demo](https://olalolo22.github.io/ProofPass-me/) also remains available.

What we have checked against the real chain:

- **ME ID check works.** The registry reads the ME ID straight from ME Hub. For an address with only real-person verification it answered "KYC level 1, need 2"; after advanced verification the same address shows as verified.
- **Real proofs, made for a real ME address.** Four proofs (one accredited-investor letter, three mock pharmacist licences) for our test address. Each one matches the program key the registry was deployed with.
- **Next:** issue the first Pass from the demo, deposit into the fund, and record the demo video.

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

## Getting the code

```bash
git clone --recurse-submodules https://github.com/Olalolo22/ProofPass-me
```

## Team

Muhammed Suleiman and Jay.
