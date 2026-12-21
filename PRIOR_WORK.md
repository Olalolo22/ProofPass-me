# Prior Work Disclosure — HARBOR

HARBOR welcomes existing projects, but only new features and improvements built during the hackathon are judged. This file separates the two.

**Baseline:** this repo's first commit. It contains no ME-specific code.

---

## 1. Reused from ProofPass (built before HARBOR)

Pulled in unchanged through `proofpass-core/`, pinned to ProofPass commit `0057d2f` (December 5, 2026):

- **The proving program.** It reads a signed PDF and checks its signature, certificate chain, signing date and exact credential wording on the user's own device. It then produces a small proof that reveals none of the document.
- **Document handling.** The tools that pull the signed parts out of a PDF.
- **The Stellar version.** Gate contract, demo markets and web app on Stellar testnet. **It is not part of this submission** and is listed only for transparency.

ProofPass history: first prototype at Stellar Hacks: Real-World ZK (June 2026), expanded during the Stellar Buildathon (November 25–30, 2026). Full details are in the ProofPass repo's README.

---

## 2. New for HARBOR

Everything below was built during the hackathon, after the baseline commit.

1. **Pass registry on ME Network.** A contract that stores each Pass against the holder's ME ID. Before issuing, it asks ME Hub directly whether the sender has an ME ID that is active and at the required verification level. [`6bdcde4`](https://github.com/Olalolo22/ProofPass-me/commit/6bdcde4), [`9731e3a`](https://github.com/Olalolo22/ProofPass-me/commit/9731e3a)
2. **Proof checking inside the registry.** The zero-knowledge proof is checked by the registry contract itself on ME Hub, with the same checker logic the ProofPass proving program targets. Nothing else is trusted beyond that program's published key. [`fc51e64`](https://github.com/Olalolo22/ProofPass-me/commit/fc51e64), tested on a real proof in [`7afb329`](https://github.com/Olalolo22/ProofPass-me/commit/7afb329)
3. **One Pass per document.** The same signed document can't be used for a second Pass, by anyone.
4. **Proofs tied to the sender.** A proof only works for the ME address it was made for, so a copied proof is useless.
5. **Live eligibility check.** One call answers "is this address eligible right now?". It re-checks the ME ID every time, so a suspended ME ID fails straight away. Passes expire and can be revoked. For now it works with the ME Hub (`me1…`) address; linked MetaMask accounts are not covered yet.
6. **Demo gated fund.** Only accepts deposits from addresses holding a valid Pass; withdrawals always work. [`708ac4f`](https://github.com/Olalolo22/ProofPass-me/commit/708ac4f)
7. **Prover for ME addresses.** Runs the unchanged ProofPass proving program and ties the proof to an ME address. [`a60648f`](https://github.com/Olalolo22/ProofPass-me/commit/a60648f)
8. **Build, deploy and use.** Repeatable contract builds checked with ME's own tooling, plus a script to deploy and use the contracts on ME testnet. [`f82c028`](https://github.com/Olalolo22/ProofPass-me/commit/f82c028), [`92646f9`](https://github.com/Olalolo22/ProofPass-me/commit/92646f9), [`7df60a6`](https://github.com/Olalolo22/ProofPass-me/commit/7df60a6)
9. **Demo app.** A phone-friendly page: your ME ID, your Pass, the gated fund, and the one call apps make. [`f310f92`](https://github.com/Olalolo22/ProofPass-me/commit/f310f92), [`0422322`](https://github.com/Olalolo22/ProofPass-me/commit/0422322), [`841cf7c`](https://github.com/Olalolo22/ProofPass-me/commit/841cf7c), [`6942204`](https://github.com/Olalolo22/ProofPass-me/commit/6942204)

10. **Deployed on ME testnet.** Registry and demo fund live on `mechain_400-1`, with every transaction recorded in [`run-records/mechain_400-1.json`](run-records/mechain_400-1.json). [`96d70e1`](https://github.com/Olalolo22/ProofPass-me/commit/96d70e1)
11. **Guide for apps.** How a front end connects to the contracts: every query and transaction, the proof-file check, and the errors users will see. [`d3e97cf`](https://github.com/Olalolo22/ProofPass-me/commit/d3e97cf)
12. **Proving on a rented machine.** One command makes a proof on a 32-core cloud machine when your own computer can't (sample documents only), and the registry can be pointed at a rebuilt proving program in one step. [`98f024e`](https://github.com/Olalolo22/ProofPass-me/commit/98f024e), [`b6591e0`](https://github.com/Olalolo22/ProofPass-me/commit/b6591e0), [`af5dcac`](https://github.com/Olalolo22/ProofPass-me/commit/af5dcac), [`7654625`](https://github.com/Olalolo22/ProofPass-me/commit/7654625), [`8dfaf24`](https://github.com/Olalolo22/ProofPass-me/commit/8dfaf24)
13. **SDK for apps.** A small JavaScript client: the one eligibility call, a full Pass status, the fund's status, and issuing a Pass, depositing and withdrawing through the user's wallet, with plain-English reasons and next steps. Tested offline. [`479f42d`](https://github.com/Olalolo22/ProofPass-me/commit/479f42d), [`ae68232`](https://github.com/Olalolo22/ProofPass-me/commit/ae68232), [`f0ba61e`](https://github.com/Olalolo22/ProofPass-me/commit/f0ba61e)

Any change we make to `proofpass-core/` during the hackathon will be listed here separately, as a new commit in the ProofPass repo.
