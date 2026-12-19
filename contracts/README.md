# ME Network contracts

## `pass-registry`

Stores Passes keyed by **ME ID**, not by wallet.

When someone submits a ProofPass proof, the registry:

1. Checks the proof was made for the sender's address, so nobody else can use it.
2. Looks up the sender's ME ID live on ME Hub and requires it to be active and at the minimum KYC level.
3. Checks the policy is on, the document's signer is approved, and the document hasn't been used before.
4. Checks the document is fresh enough for the policy.
5. Checks the zero-knowledge proof (SP1 Groth16, same proving program as the Stellar version).
6. Records the Pass against the ME ID.

Apps ask one question, `is_eligible { address, policy_id }`. It re-checks the ME ID every time, so a suspended ME ID stops working straight away.

Status: in progress. Run the tests with `cargo test`.

## `gated-vault`

A demo fund that only accredited investors may enter, standing in for a tokenized Treasury fund.

- **Deposit:** only accepted if the registry says the sender's ME ID holds a valid Pass for the vault's policy. If not, the error says why, for example "no Pass for this ME ID".
- **Withdraw:** always allowed. If a Pass expires or is revoked, the holder can't add more money but can always take their own money out.
- **`can_deposit { address }`:** lets the app show "you're in" or "here's why not" before the user signs anything.

The vault keeps its own copy of the one registry query it uses, so it doesn't pull in the registry's proof-checking code. A test pins the message format so the two stay in sync.
