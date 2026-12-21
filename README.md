# ProofPass on ME Network

[![track](https://img.shields.io/badge/HARBOR-AI%20%26%20Trust%20Infrastructure-1f3a5f)](#for-the-judges)
[![contracts](https://github.com/Olalolo22/ProofPass-me/actions/workflows/contracts.yml/badge.svg)](https://github.com/Olalolo22/ProofPass-me/actions/workflows/contracts.yml)
[![live](https://img.shields.io/badge/live-ME%20Hub%20testnet-1f7a4d)](docs/EVIDENCE.md)
[![passes](https://img.shields.io/badge/Passes%20issued%20on%20chain-2-1f7a4d)](#one-full-loop-on-me-testnet)

**ME ID says who you are. ProofPass says what you qualify for.**

Today, to prove you qualify for something, you hand your documents to every app that asks. With ProofPass you prove it once, on your own computer, from a signed document. You get a reusable **Pass** tied to your verified ME ID. The document never leaves you. Any ME app checks the Pass with one call and gets yes or no.

Built for the MetaEarth Hackathon 2026: HARBOR (AI & Trust Infrastructure track).

| | |
|---|---|
| **Demo video (3:39, English narration)** | https://youtu.be/e3Ll41GGsuY |
| **Try it live** | https://proof-pass-me.vercel.app/me-demo/ (no wallet needed: paste any `me1…` address) |
| **Proof that it works** | [`docs/EVIDENCE.md`](docs/EVIDENCE.md), every claim next to a link you can open |
| **For app builders** | [`docs/INTEGRATION.md`](docs/INTEGRATION.md) and [`sdk/`](sdk/) |
| **What is new for HARBOR** | [`PRIOR_WORK.md`](PRIOR_WORK.md) |

## What a Pass gives ME apps

1. **One person, one Pass.** The same signed document can't create Passes for two different ME IDs.
2. **Tied to a verified human.** A Pass is only issued to an active ME ID at advanced verification.
3. **Instant shut-off.** If an ME ID is suspended, every Pass tied to it stops working everywhere.
4. **One call for every app.** The app asks "is this ME ID eligible for this policy?" and gets yes or no. A fund, a pharmacy or a job board all use the same check.

The demo fund on the site is only an example app, to show the whole loop end to end: locked without a Pass, open with one.

## For the judges

| Judged on | Where to see it |
|---|---|
| **Technical implementation** | Two CosmWasm contracts on ME Hub testnet: a Pass registry that checks a zero-knowledge proof on chain, and a demo fund that asks it before taking a deposit ([`contracts/`](contracts/)). Tests and the deployable build run on every push ([contracts workflow](https://github.com/Olalolo22/ProofPass-me/actions/workflows/contracts.yml)). Two real Passes issued: [One full loop](#one-full-loop-on-me-testnet) |
| **Depth of ME Network use** | The registry asks ME Hub for the sender's ME ID before every Pass and on every eligibility check, so a Pass belongs to a verified person, not a wallet: [Every ME feature it uses](#every-me-network-feature-it-uses) |
| **Product value** | Any ME app gets "does this person qualify?" in one call, without collecting documents. The same Pass works for a fund, a pharmacy or a job board: [`docs/INTEGRATION.md`](docs/INTEGRATION.md), [`sdk/`](sdk/) |
| **Innovation** | Facts from a real signed PDF (signature, certificate chain, date, wording) are proved on the user's own computer, and only the proof reaches the chain. Tied to ME ID, one document makes one Pass for one person |
| **User experience** | The [live demo](https://proof-pass-me.vercel.app/me-demo/) needs no wallet to look around, explains in plain words why an address doesn't qualify, and checks the proof file in the browser before the wallet signs |

## Every ME Network feature it uses

| ME feature | What ProofPass does with it | Where |
|---|---|---|
| **ME ID** (ME Hub's identity module) | Reads the sender's ME ID live from ME Hub, through the `/metaearth.did.Query/Did` query, before issuing a Pass | [`me_id.rs`](contracts/pass-registry/src/me_id.rs) |
| **ME ID verification level** | Only issues a Pass to an active ME ID at advanced verification (level 2). On testnet, a level 1 address got the answer "KYC level 1, need 2" | [`run-records`](run-records/mechain_400-1.json) (`min_kyc_level: 2`) |
| **ME ID status** | Re-checks the ME ID on every eligibility check, so a suspended ME ID stops working everywhere straight away | `is_eligible` in [`contract.rs`](contracts/pass-registry/src/contract.rs) |
| **One ME ID, one Pass** | Passes are stored by ME ID, not by wallet, and a document can only be used once | [`state.rs`](contracts/pass-registry/src/state.rs) |
| **ME Hub smart contracts** (CosmWasm) | Both contracts are built for ME Hub's runtime and checked with its own tooling before deploying | [`scripts/build.sh`](scripts/build.sh) |
| **ME Hub testnet** (`mechain_400-1`) | Deploys, Passes and lookups all run there, with explorer links for each | [`docs/EVIDENCE.md`](docs/EVIDENCE.md) |

## How it works

```mermaid
graph TD
  Doc["Signed PDF<br/>stays on your computer"] --> Prover["Prover<br/>makes a small proof"]
  Prover --> Proof["Proof file<br/>reveals nothing in the document"]
  Proof --> Wallet["Your wallet<br/>Keplr or Leap"]
  Wallet --> Registry["Pass registry<br/>on ME Hub"]
  MEID["Your ME ID<br/>on ME Hub"] --> Registry
  Registry --> Pass["Pass<br/>tied to your ME ID"]
  App["Any ME app<br/>e.g. the demo fund"] -->|"is this ME ID eligible?"| Registry
  Registry -->|"yes or no, and why"| App
```

1. You make a proof from your signed document on your own computer. The document never leaves it.
2. You send only the proof, from your wallet. The registry checks it was made for your address, asks ME Hub for your ME ID, and checks the proof.
3. If everything holds, it records a Pass against your ME ID.
4. Any app asks one question and gets yes or no, with a plain reason when it's no.

## One full loop on ME testnet

Everything here happened on `mechain_400-1`, and each step can be opened in the explorer.

| Step | What happened | Transaction |
|---|---|---|
| 1. Deploy | Pass registry and demo fund uploaded and set up, with two kinds of Pass switched on | 8 transactions in [`run-records`](run-records/mechain_400-1.json) |
| 2. ME ID | The test address had real-person verification only, and the registry answered "KYC level 1, need 2". After advanced verification on ME's testnet, the same address showed as verified | ME ID `2612209426325` |
| 3. Proofs | Four proofs made for that address from signed PDFs, each 9 to 13 minutes on a rented 32-core machine | Program key `0x00ab001b…2a66` |
| 4. Pharmacist Pass | Issued from the live site, signed with Keplr | [`78BB0CEA…2556F9C7`](https://www.explorer-testnet.me/tx/78BB0CEAF46AA68BE9EE55684D49CFCE8277FE9ECC38C8ED62546CE92556F9C7) |
| 5. Accredited investor Pass | Issued the same way. This is the Pass the demo fund asks for, so the fund opened to this ME ID | [`EDEC213B…C29E22A`](https://www.explorer-testnet.me/tx/EDEC213B9B133FF1A927C9D70E92FACBAEA5DBA7442109F9171ED1A28C29E22A) |

## What works today, and what doesn't

- **Works, on ME testnet:** two real Passes issued from the site with a Keplr wallet, the ME ID check, the fund following the Pass, the SDK, and proofs made from real signed documents.
- **Proving runs on the user's own computer, or a rented one.** It takes about 9 to 13 minutes on a strong machine.
- **Not built yet:** proving on phones, private cloud proving (TEE), mainnet. These are on the roadmap below, not in the demo.
- **ME Pass Mini App:** applied on December 20, 2026, pending review.

## Status (December 21, 2026)

**Live on ME testnet** (`mechain_400-1`):

- **Pass registry:** `me13hghx9yws08vu02vxum2g5mq9xlrs4ywc5jawcrp0tejpqcepm8shk56x0`
- **Demo fund:** `me10pa0ap84rzkajdd3e3fw0rc5khenhllkvc6kzxd9c3tjzytn0hgs8fu9rd`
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

# Contract tests (18 Rust tests; CI also builds the deployable contracts)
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

## Originality

ProofPass started before HARBOR, on Stellar. Only the proving program that reads the signed PDF is reused, pulled in unchanged at a fixed version. Everything ME-specific (the registry, the ME ID checks, the demo fund, the prover's ME address binding, the site, the SDK and the deploy tooling) was built during the hackathon. [`PRIOR_WORK.md`](PRIOR_WORK.md) lists each piece with its commits.

The libraries it builds on were not written by us: SP1 and its proof checker, CosmWasm, CosmJS, and ME Hub itself. They are used as published.

AI coding assistants wrote much of the code and the documents, under our direction, and many commits name the assistant in a `Co-Authored-By` line. We set the design, ran every deploy and Pass ourselves, and approved every push.

## Team

Team Frag: Victory Jason Etumonu (Jay, team captain) and Muhammed Suleiman.

Captain's ME ID: `2611291148892` (wallet `me1kxhcsfjv97mst3s0wtnheuryeeftfgjkjrtnrs`), as registered for HARBOR.
