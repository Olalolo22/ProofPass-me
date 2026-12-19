# ME prover

Makes a ProofPass proof for an **ME Network address**.

It runs the **same, unchanged** ProofPass proving program as the Stellar version, pulled in through the `proofpass-core` submodule. The only ME-specific part is the wallet binding: the proof is tied to `sha256(your ME address)`, which is exactly what the Pass registry recomputes from whoever sends the transaction. Nobody else can use your proof.

## Steps

From this folder, after `git submodule update --init`:

1. **Build the proving program once** (needs the SP1 toolchain, `sp1up`):
   ```bash
   cd ../proofpass-core/sp1-zk-accredited-investor/program && cargo prove build && cd -
   ```
2. **Check your document in seconds** (no proof yet):
   ```bash
   cargo run --release -- --pdf <signed.pdf> --policy-id 1 --me-address <your ME address>
   ```
3. **Make the proof** (CPU, roughly 15 minutes on a strong laptop):
   ```bash
   cargo run --release --features native-gnark -- \
     --pdf <signed.pdf> --policy-id 1 --me-address <your ME address> --out me_proof.json
   ```
   Add `--execute-only` for a fast dry run that prints the step count.

`me_proof.json` holds the proof, its public values, the program key to set up the registry with, and an `issue_pass_msg` you can send to the registry as-is.

## Notes

- SP1 is pinned to **6.3.1** (the lockfile is copied from ProofPass) so the proof matches the registry's built-in checker.
- If the build complains about `protoc`, install `protobuf-compiler`.
- Use the address that will send the `issue_pass` transaction (the `me1…`-style ME Hub address), not a `0x` MetaMask address.
