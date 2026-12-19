//! Run with `cargo test` from this folder. Confirms that the Pass registry's
//! built-in SP1 Groth16 checker uses SP1 6.3.1's exact constants and gives the
//! same answers as SP1's official `sp1-verifier` crate.

#[cfg(test)]
mod tests {
    use pass_registry::groth16::{verify_sp1_groth16, GROTH16_VK_BYTES, VK_ROOT};

    #[test]
    fn vk_root_matches_sp1() {
        assert_eq!(VK_ROOT, *sp1_verifier::VK_ROOT_BYTES);
    }

    #[test]
    fn groth16_vk_matches_sp1() {
        assert_eq!(GROTH16_VK_BYTES, *sp1_verifier::GROTH16_VK_BYTES);
    }

    #[derive(serde::Deserialize)]
    struct Inputs {
        wallet_hash: String,
        policy_id: u32,
        issuer_hash: String,
        nullifier: String,
        doc_timestamp: u64,
    }
    #[derive(serde::Deserialize)]
    struct ProofFile {
        raw_sp1_proof_hex: String,
        program_vkey_hash: String,
        public_inputs: Inputs,
    }

    fn h(s: &str) -> Vec<u8> {
        hex::decode(s.trim_start_matches("0x")).unwrap()
    }

    #[test]
    fn both_checkers_agree_on_a_real_proof_and_a_tampered_one() {
        let text = std::fs::read_to_string(concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/../../contracts/pass-registry/tests/fixtures/stellar_pharmacist_proof.json"
        ))
        .unwrap();
        let f: ProofFile = serde_json::from_str(&text).unwrap();
        let raw = h(&f.raw_sp1_proof_hex);
        let p = &f.public_inputs;
        let mut pv = h(&p.wallet_hash);
        pv.extend(p.policy_id.to_le_bytes());
        pv.extend(h(&p.issuer_hash));
        pv.extend(h(&p.nullifier));
        pv.extend(p.doc_timestamp.to_le_bytes());

        let sp1 = |pv: &[u8]| {
            sp1_verifier::Groth16Verifier::verify(
                &raw,
                pv,
                &f.program_vkey_hash,
                *sp1_verifier::GROTH16_VK_BYTES,
            )
            .is_ok()
        };
        let ours = |pv: &[u8]| verify_sp1_groth16(&raw, pv, &f.program_vkey_hash).is_ok();

        assert!(ours(&pv) && sp1(&pv));
        let mut bad = pv.clone();
        bad[0] ^= 1;
        assert!(!ours(&bad) && !sp1(&bad));
    }
}
