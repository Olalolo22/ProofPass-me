# ProofPass on ME Network

**Prove you're eligible once, from a signed document that never leaves your phone, and tie that proof to your verified ME ID.**

This repo brings ProofPass to ME Network for the MetaEarth Hackathon 2026: HARBOR (AI & Trust Infrastructure track).

ProofPass already turns a digitally signed real-world document, such as an accountant's letter confirming someone is an accredited investor, into a reusable on-chain "Pass". Apps and investment vaults can check that Pass in one call without ever seeing the document.

On ME Network, each Pass is tied to a real, verified ME ID rather than a bare wallet. That gives three things a wallet alone can't:

1. **One person, one Pass.** The same signed document can't be used to create Passes for two different ME IDs.
2. **Checked against a verified human.** A Pass can only be issued to an active ME ID at the advanced verification level.
3. **Instant shut-off.** If an ME ID is suspended, every Pass tied to it stops working right away, everywhere.

## Status

**Baseline only.** Nothing ME-specific has been built yet. See [PRIOR_WORK.md](PRIOR_WORK.md) for what we're reusing and what will be new.

## How this repo is laid out

- **`proofpass-core/`**: the existing ProofPass project, pulled in at a fixed version instead of copied. It reads the signed document and creates the proof.
- **`contracts/`**: the ME Network contracts (Pass registry keyed by ME ID, plus a demo gated vault).
- **`app/`**: the demo app judges can try.
- **`run-records/`**: contract addresses, transaction hashes and explorer links from ME testnet.

## Getting the code

```bash
git clone --recurse-submodules https://github.com/Olalolo22/ProofPass-me
```

## Team

Muhammed Suleiman and Jay.
