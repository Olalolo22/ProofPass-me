#![cfg_attr(not(feature = "sp1"), allow(dead_code, unused_imports))]
//! `prove-me`: make a ProofPass proof bound to an ME Network address.
//!
//! Same proving program as the Stellar version, unchanged. The only
//! difference is the wallet binding: on ME the proof commits
//! `wallet_hash = sha256(<bech32 ME address>)`, which is exactly what the
//! Pass registry recomputes from the transaction sender.
//!
//! Usage (from `prover/`):
//!
//!   # 1. Build the proving program once (from the submodule):
//!   cd ../proofpass-core/sp1-zk-accredited-investor/program && cargo prove build && cd -
//!
//!   # 2. Dry run: checks the document and counts steps (seconds, no proof):
//!   cargo run --release -- --pdf ../proofpass-core/sp1-zk-accredited-investor/script/attestation.pdf \
//!     --policy-id 1 --me-address <your ME address> --execute-only
//!
//!   # 3. Real proof (CPU, ~15 min on a strong laptop):
//!   cargo run --release --features native-gnark -- --pdf <signed.pdf> \
//!     --policy-id 1 --me-address <your ME address> --out me_proof.json
//!
//! The output JSON holds the proof, the 108 public bytes, and a ready-to-send
//! `issue_pass` message for the Pass registry.

use base64::Engine;
use proofpass_core::{
    compute_hints, verify_and_extract, CommittedPublicValues, ProofHints,
    POLICY_ACCREDITED_INVESTOR, POLICY_LICENSED_PHARMACIST,
};
use serde::Serialize;
use sha2::{Digest, Sha256};
use std::fs;

const DIGICERT_ROOT_G4_DER: &[u8] =
    include_bytes!("../../proofpass-core/sp1-zk-accredited-investor/certs/digicert_root_g4.der");
const TESTNET_MOCK_PHARMACY_ROOT_DER: &[u8] = include_bytes!(
    "../../proofpass-core/sp1-zk-accredited-investor/certs/testnet_mock_pharmacy_root.der"
);

const DEFAULT_ELF: &str = "../proofpass-core/sp1-zk-accredited-investor/target/elf-compilation/riscv64im-succinct-zkvm-elf/release/zk-accredited-investor-program";

struct Args {
    pdf: String,
    policy_id: u32,
    me_address: String,
    out: String,
    elf: String,
    execute_only: bool,
}

fn usage() -> ! {
    eprintln!(
        "usage: prove-me --pdf <signed.pdf> --policy-id <1|2> --me-address <bech32> \
         [--out me_proof.json] [--elf <path>] [--execute-only]"
    );
    std::process::exit(2)
}

fn parse_args() -> Args {
    let mut pdf = None;
    let mut policy_id = POLICY_ACCREDITED_INVESTOR;
    let mut me_address = None;
    let mut out = "me_proof.json".to_string();
    let mut elf = std::env::var("PROOFPASS_ELF").unwrap_or_else(|_| DEFAULT_ELF.to_string());
    let mut execute_only = false;

    let mut it = std::env::args().skip(1);
    while let Some(a) = it.next() {
        match a.as_str() {
            "--pdf" => pdf = it.next(),
            "--policy-id" => {
                policy_id = it
                    .next()
                    .and_then(|v| v.parse().ok())
                    .unwrap_or_else(|| usage())
            }
            "--me-address" => me_address = it.next(),
            "--out" => out = it.next().unwrap_or_else(|| usage()),
            "--elf" => elf = it.next().unwrap_or_else(|| usage()),
            "--execute-only" => execute_only = true,
            "-h" | "--help" => usage(),
            other => {
                eprintln!("unknown argument: {other}");
                usage()
            }
        }
    }
    Args {
        pdf: pdf.unwrap_or_else(|| usage()),
        policy_id,
        me_address: me_address.unwrap_or_else(|| usage()),
        out,
        elf,
        execute_only,
    }
}

/// Must match `pass_registry::proof::me_wallet_hash`: sha256 of the address string.
fn me_wallet_hash(address: &str) -> [u8; 32] {
    Sha256::digest(address.as_bytes()).into()
}

fn check_me_address(address: &str) {
    match bech32::decode(address) {
        Ok((hrp, _)) => println!("  ME address:  {address} (prefix \"{hrp}\")"),
        Err(e) => {
            eprintln!(
                "\"{address}\" is not a bech32 address ({e}). Use the ME Hub address that will \
                 send the issue_pass transaction, not a 0x MetaMask address."
            );
            std::process::exit(2)
        }
    }
}

#[derive(Serialize)]
struct PublicInputsJson {
    wallet_hash: String,
    policy_id: u32,
    issuer_hash: String,
    nullifier: String,
    doc_timestamp: u64,
}

#[derive(Serialize)]
struct IssuePassBody {
    proof: String,
    public_values: String,
}

#[derive(Serialize)]
struct IssuePassMsg {
    issue_pass: IssuePassBody,
}

#[derive(Serialize)]
struct ProofFile {
    me_address: String,
    program_vkey_hash: String,
    raw_sp1_proof_hex: String,
    public_values_hex: String,
    public_inputs: PublicInputsJson,
    /// Send this as the execute message to the Pass registry.
    issue_pass_msg: IssuePassMsg,
}

fn public_inputs_json(c: &CommittedPublicValues) -> PublicInputsJson {
    PublicInputsJson {
        wallet_hash: format!("0x{}", hex::encode(c.wallet_hash)),
        policy_id: c.policy_id,
        issuer_hash: format!("0x{}", hex::encode(c.issuer_hash)),
        nullifier: format!("0x{}", hex::encode(c.nullifier)),
        doc_timestamp: c.doc_timestamp,
    }
}

#[tokio::main]
async fn main() {
    let args = parse_args();
    let pdf = fs::read(&args.pdf).unwrap_or_else(|e| panic!("can't read {}: {e}", args.pdf));

    println!("=== ProofPass on ME: pre-flight check ===");
    println!("  PDF:         {} ({} bytes)", args.pdf, pdf.len());
    println!("  Policy:      {}", args.policy_id);
    check_me_address(&args.me_address);
    let wallet_hash = me_wallet_hash(&args.me_address);
    println!("  Wallet hash: 0x{}", hex::encode(wallet_hash));

    let hints = compute_hints(&pdf, args.policy_id)
        .expect("couldn't find the signature or the policy wording in this PDF");
    let roots: &[&[u8]] = match args.policy_id {
        POLICY_ACCREDITED_INVESTOR => &[DIGICERT_ROOT_G4_DER],
        POLICY_LICENSED_PHARMACIST => &[DIGICERT_ROOT_G4_DER, TESTNET_MOCK_PHARMACY_ROOT_DER],
        other => panic!("unsupported policy {other}"),
    };

    // Run the same checks the proving program will run, on the host first,
    // so a bad document fails in seconds instead of after a long proof.
    let expected = verify_and_extract(&pdf, hints, args.policy_id, wallet_hash, roots)
        .expect("document failed the ProofPass checks; the proof would fail too");
    println!("  Pre-flight:  PASSED");
    println!("  Issuer hash: 0x{}", hex::encode(expected.issuer_hash));
    println!("  Nullifier:   0x{}", hex::encode(expected.nullifier));
    println!("  Signed at:   {} (unix seconds)", expected.doc_timestamp);

    prove(&args, pdf, hints, wallet_hash, expected).await;
}

#[cfg(not(feature = "sp1"))]
async fn prove(
    _: &Args,
    _: Vec<u8>,
    _: ProofHints,
    _: [u8; 32],
    _: CommittedPublicValues,
) {
    println!(
        "\nPre-flight only. Rebuild with `--features native-gnark` (or `sp1`, `cuda`, \
         `network`) to make a proof."
    );
}

#[cfg(feature = "sp1")]
async fn prove(
    args: &Args,
    pdf: Vec<u8>,
    hints: ProofHints,
    wallet_hash: [u8; 32],
    expected: CommittedPublicValues,
) {
    use sp1_sdk::{
        Elf, HashableKey, ProveRequest, Prover, ProverClient, ProvingKey,
        SP1ProofWithPublicValues, SP1Stdin,
    };
    use std::time::Instant;

    let elf = fs::read(&args.elf).unwrap_or_else(|e| {
        panic!(
            "can't read the proving program at {} ({e}). Build it first: \
             cd ../proofpass-core/sp1-zk-accredited-investor/program && cargo prove build",
            args.elf
        )
    });

    // Same inputs, same order, as the Stellar prover.
    let mut stdin = SP1Stdin::new();
    stdin.write_vec(pdf);
    stdin.write(&hints);
    stdin.write(&args.policy_id);
    stdin.write(&wallet_hash);

    let client = ProverClient::from_env().await;

    if args.execute_only {
        let t = Instant::now();
        let (public_values, report) = client
            .execute(Elf::from(elf), stdin)
            .await
            .expect("proving program failed");
        assert_eq!(public_values.as_slice(), &expected.to_bytes());
        println!("\n=== Dry run ===");
        println!("  Time:   {:.2?}", t.elapsed());
        println!("  Cycles: {}", report.total_instruction_count());
        return;
    }

    let t_setup = Instant::now();
    let pk = client.setup(Elf::from(elf)).await.expect("setup failed");
    let setup_time = t_setup.elapsed();
    let vkey_hash = pk.verifying_key().bytes32();

    let t_prove = Instant::now();
    let proof: SP1ProofWithPublicValues = client
        .prove(&pk, stdin)
        .groth16()
        .await
        .expect("proof generation failed");
    let prove_time = t_prove.elapsed();

    let public_values = proof.public_values.as_slice().to_vec();
    assert_eq!(
        public_values,
        expected.to_bytes(),
        "proof's public values differ from the pre-flight check"
    );
    let raw = proof.bytes();

    let b64 = base64::engine::general_purpose::STANDARD;
    let file = ProofFile {
        me_address: args.me_address.clone(),
        program_vkey_hash: vkey_hash.clone(),
        raw_sp1_proof_hex: hex::encode(&raw),
        public_values_hex: hex::encode(&public_values),
        public_inputs: public_inputs_json(&expected),
        issue_pass_msg: IssuePassMsg {
            issue_pass: IssuePassBody {
                proof: b64.encode(&raw),
                public_values: b64.encode(&public_values),
            },
        },
    };
    fs::write(&args.out, serde_json::to_string_pretty(&file).unwrap())
        .unwrap_or_else(|e| panic!("can't write {}: {e}", args.out));

    println!("\n=== Proof ready ===");
    println!("  Setup time:        {setup_time:.2?} (one-time per program version)");
    println!("  Prove time:        {prove_time:.2?}");
    println!("  Program vkey hash: {vkey_hash}  (instantiate the registry with this)");
    println!("  Written to:        {}", args.out);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn wallet_hash_is_sha256_of_address_string() {
        // Must match the registry's me_wallet_hash.
        let h = me_wallet_hash("me1example");
        assert_eq!(h, <[u8; 32]>::from(Sha256::digest(b"me1example")));
    }

    #[test]
    fn preflight_passes_on_the_sample_pdf() {
        let pdf = fs::read(
            "../proofpass-core/sp1-zk-accredited-investor/script/attestation.pdf",
        )
        .unwrap();
        let wallet = me_wallet_hash("me1qyqszqgpqyqszqgpqyqszqgpqyqszqgpjnp7du");
        let hints = compute_hints(&pdf, POLICY_ACCREDITED_INVESTOR).unwrap();
        let out = verify_and_extract(
            &pdf,
            hints,
            POLICY_ACCREDITED_INVESTOR,
            wallet,
            &[DIGICERT_ROOT_G4_DER],
        )
        .unwrap();
        assert_eq!(out.wallet_hash, wallet);
        assert_eq!(out.to_bytes().len(), 108);
    }
}
