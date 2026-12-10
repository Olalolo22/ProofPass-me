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

*Filled in as we ship, with commit links. Planned scope:*

1. **Pass registry on ME Network.** A contract that stores Passes keyed by ME ID and checks each ME ID live (active, advanced verification) when a Pass is issued.
2. **One Pass per document per ME ID.** The same signed document can't mint Passes for two people.
3. **Live eligibility check.** One call answers "is this address eligible?". It works with an ME ID's main account or its linked MetaMask account, and fails straight away if the ME ID is suspended.
4. **Proof checking on ME Network.** Either inside the registry contract, or on ME's EVM side and passed to the registry. Whichever we use, it will be stated here plainly, including anything we have to trust.
5. **Demo gated vault.** A small vault that only accepts deposits from addresses with a valid Pass.
6. **Demo app and run records.** A working app for judges, plus contract and transaction records from ME testnet.

Any change we make to `proofpass-core/` during the hackathon will be listed here separately, as a new commit in the ProofPass repo.
