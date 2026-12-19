# ME Network contracts

## `pass-registry`

Stores Passes keyed by **ME ID**, not by wallet.

When someone submits a ProofPass proof, the registry:

1. Checks the proof was made for the sender's address, so nobody else can use it.
2. Looks up the sender's ME ID live on ME Hub and requires it to be active and at the minimum KYC level.
3. Checks the policy is on, the document's signer is approved, and the document hasn't been used before.
4. Checks the document is fresh enough for the policy.
5. Checks the zero-knowledge proof. **Not wired up yet**: until the next commit, issuing a Pass always fails.
6. Records the Pass against the ME ID.

Apps ask one question, `is_eligible { address, policy_id }`. It re-checks the ME ID every time, so a suspended ME ID stops working straight away.

Status: in progress. Run the tests with `cargo test`.
