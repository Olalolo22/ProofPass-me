//! SP1 Groth16 proof checking for CosmWasm.
//!
//! Adapted from `sp1-verifier` v6.3.1 (Succinct Labs, MIT OR Apache-2.0),
//! `src/groth16/{mod,verify,converter}.rs`, `src/converter.rs` and
//! `src/utils.rs`. Same maths, same checks, same BN254 library
//! (`substrate-bn-succinct-rs` 0.6.0).
//!
//! Why not depend on `sp1-verifier` directly? Its 6.3.1 release pulls in the
//! whole SP1 recursion stack (and `getrandom`) even with default features off,
//! which does not build for a CosmWasm contract. The only thing that needed it
//! was a fixed constant (`VK_ROOT`), which we pin below and check against the
//! real crate in tests.

use std::cmp::Ordering;

use bn::{pairing_batch, AffineG1, AffineG2, Fq, Fq2, Fr, Gt, G1, G2};
use sha2::{Digest, Sha256};

/// SP1 6.3.1's Groth16 verifying key (`sp1-verifier` `vk-artifacts/groth16_vk.bin`).
pub const GROTH16_VK_BYTES: &[u8] = include_bytes!("sp1_groth16_vk_v6.3.1.bin");

/// SP1 6.3.1's recursion verifying-key root, as computed by `sp1-verifier`'s
/// `VK_ROOT_BYTES`. Pinned here; `tests::vk_root_matches_sp1` checks it.
pub const VK_ROOT: [u8; 32] = [
    0x00, 0x2f, 0x85, 0x0e, 0xe9, 0x98, 0x97, 0x4d, 0x6c, 0xc0, 0x0e, 0x50, 0xcd, 0x08, 0x14, 0xb0,
    0x98, 0xc0, 0x5b, 0xfa, 0xde, 0x46, 0x6d, 0x28, 0x57, 0x32, 0x40, 0xd0, 0x57, 0xf2, 0x53, 0x52,
];

const VK_HASH_PREFIX_LENGTH: usize = 4;
const GROTH16_PROOF_LENGTH: usize = 256;

const MASK: u8 = 0b11 << 6;
const COMPRESSED_POSITIVE: u8 = 0b10 << 6;
const COMPRESSED_NEGATIVE: u8 = 0b11 << 6;
const COMPRESSED_INFINITY: u8 = 0b01 << 6;

#[derive(Debug, PartialEq, Eq)]
pub enum Groth16Error {
    InvalidData,
    InvalidPoint,
    InvalidProgramVkeyHash,
    Groth16VkeyHashMismatch,
    VkeyRootMismatch,
    ExitCodeMismatch,
    PrepareInputsFailed,
    ProofVerificationFailed,
}

#[derive(Clone, Copy, PartialEq, Eq)]
enum Flag {
    Positive,
    Negative,
    Infinity,
}

/// Verify an SP1 Groth16 proof exactly as `sp1_verifier::Groth16Verifier::verify` does.
///
/// * `proof` - the raw bytes from SP1's `proof.bytes()`
/// * `sp1_public_inputs` - the program's committed public bytes
/// * `sp1_vkey_hash` - the program vkey hash, `0x`-prefixed hex (`vk.bytes32()`)
pub fn verify_sp1_groth16(
    proof: &[u8],
    sp1_public_inputs: &[u8],
    sp1_vkey_hash: &str,
) -> Result<(), Groth16Error> {
    let groth16_vk = GROTH16_VK_BYTES;
    if proof.len() < VK_HASH_PREFIX_LENGTH + 96 {
        return Err(Groth16Error::InvalidData);
    }

    // The proof must come from SP1's Groth16 key for this version.
    let vk_prefix = &Sha256::digest(groth16_vk)[..VK_HASH_PREFIX_LENGTH];
    if vk_prefix != &proof[..VK_HASH_PREFIX_LENGTH] {
        return Err(Groth16Error::Groth16VkeyHashMismatch);
    }

    let sp1_vkey_hash = decode_sp1_vkey_hash(sp1_vkey_hash)?;
    let exit_code = read32(proof, VK_HASH_PREFIX_LENGTH)?;
    let vk_root = read32(proof, VK_HASH_PREFIX_LENGTH + 32)?;
    let proof_nonce = read32(proof, VK_HASH_PREFIX_LENGTH + 64)?;

    if vk_root != VK_ROOT {
        return Err(Groth16Error::VkeyRootMismatch);
    }
    // The program must have finished normally (exit code 0).
    if exit_code != [0u8; 32] {
        return Err(Groth16Error::ExitCodeMismatch);
    }

    let gnark_proof = &proof[VK_HASH_PREFIX_LENGTH + 96..];

    // SP1 programs may commit public values hashed with SHA-256 (the default)
    // or Blake3. Try SHA-256 first, then Blake3, as sp1-verifier does.
    let with_sha = [
        sp1_vkey_hash,
        hash_public_inputs(sp1_public_inputs, sha256_hash),
        exit_code,
        vk_root,
        proof_nonce,
    ];
    if verify_gnark_proof(gnark_proof, &with_sha, groth16_vk).is_ok() {
        return Ok(());
    }
    let with_blake3 = [
        sp1_vkey_hash,
        hash_public_inputs(sp1_public_inputs, blake3_hash),
        exit_code,
        vk_root,
        proof_nonce,
    ];
    verify_gnark_proof(gnark_proof, &with_blake3, groth16_vk)
}

fn read32(buf: &[u8], at: usize) -> Result<[u8; 32], Groth16Error> {
    buf.get(at..at + 32)
        .and_then(|s| s.try_into().ok())
        .ok_or(Groth16Error::InvalidData)
}

fn verify_gnark_proof(
    proof: &[u8],
    public_inputs: &[[u8; 32]],
    groth16_vk: &[u8],
) -> Result<(), Groth16Error> {
    let proof = load_proof(proof)?;
    let vk = load_verifying_key(groth16_vk)?;
    let inputs = public_inputs
        .iter()
        .map(|i| Fr::from_slice(i).map_err(|_| Groth16Error::InvalidData))
        .collect::<Result<Vec<_>, _>>()?;
    verify_algebraic(&vk, &proof, &inputs)
}

struct Proof {
    ar: AffineG1,
    krs: AffineG1,
    bs: AffineG2,
}

struct VerifyingKey {
    alpha: AffineG1,
    k: Vec<AffineG1>,
    beta: AffineG2,
    gamma: AffineG2,
    delta: AffineG2,
}

fn verify_algebraic(vk: &VerifyingKey, proof: &Proof, inputs: &[Fr]) -> Result<(), Groth16Error> {
    if inputs.len() + 1 != vk.k.len() {
        return Err(Groth16Error::PrepareInputsFailed);
    }
    let prepared: G1 = inputs
        .iter()
        .zip(vk.k.iter().skip(1))
        .fold(vk.k[0], |acc, (i, b)| {
            if *i != Fr::zero() {
                acc + (*b * *i)
            } else {
                acc
            }
        })
        .into();

    if pairing_batch(&[
        (-Into::<G1>::into(proof.ar), proof.bs.into()),
        (prepared, vk.gamma.into()),
        (proof.krs.into(), vk.delta.into()),
        (vk.alpha.into(), -Into::<G2>::into(vk.beta)),
    ]) == Gt::one()
    {
        Ok(())
    } else {
        Err(Groth16Error::ProofVerificationFailed)
    }
}

/// Gnark proof: two uncompressed G1 points and one uncompressed G2 point.
fn load_proof(buf: &[u8]) -> Result<Proof, Groth16Error> {
    if buf.len() != GROTH16_PROOF_LENGTH {
        return Err(Groth16Error::InvalidData);
    }
    Ok(Proof {
        ar: uncompressed_g1(&buf[..64])?,
        bs: uncompressed_g2(&buf[64..192])?,
        krs: uncompressed_g1(&buf[192..256])?,
    })
}

fn load_verifying_key(buf: &[u8]) -> Result<VerifyingKey, Groth16Error> {
    if buf.len() < 292 {
        return Err(Groth16Error::InvalidData);
    }
    let alpha = compressed_g1(&buf[..32])?;
    let beta = compressed_g2(&buf[64..128])?;
    let gamma = compressed_g2(&buf[128..192])?;
    let delta = compressed_g2(&buf[224..288])?;

    let num_k = u32::from_be_bytes([buf[288], buf[289], buf[290], buf[291]]) as usize;
    if buf.len() < 292 + num_k * 32 {
        return Err(Groth16Error::InvalidData);
    }
    let k = (0..num_k)
        .map(|i| compressed_g1(&buf[292 + i * 32..292 + (i + 1) * 32]))
        .collect::<Result<Vec<_>, _>>()?;

    Ok(VerifyingKey {
        alpha,
        k,
        beta: -beta,
        gamma,
        delta,
    })
}

fn deserialize_with_flags(buf: &[u8]) -> Result<(Fq, Flag), Groth16Error> {
    if buf.len() != 32 {
        return Err(Groth16Error::InvalidData);
    }
    let m = buf[0] & MASK;
    if m == 0 {
        return Err(Groth16Error::InvalidPoint);
    }
    if m == COMPRESSED_INFINITY {
        if buf[0] & !MASK == 0 && buf[1..].iter().all(|&b| b == 0) {
            return Ok((Fq::zero(), Flag::Infinity));
        }
        return Err(Groth16Error::InvalidPoint);
    }
    let mut x = [0u8; 32];
    x.copy_from_slice(buf);
    x[0] &= !MASK;
    let x = Fq::from_be_bytes_mod_order(&x).map_err(|_| Groth16Error::InvalidData)?;
    let flag = match m {
        COMPRESSED_POSITIVE => Flag::Positive,
        COMPRESSED_NEGATIVE => Flag::Negative,
        _ => return Err(Groth16Error::InvalidPoint),
    };
    Ok((x, flag))
}

/// Compressed G1 from the (public, fixed) verifying key. Not checked on-curve,
/// matching sp1-verifier: the key is a known constant.
fn compressed_g1(buf: &[u8]) -> Result<AffineG1, Groth16Error> {
    let (x, flag) = deserialize_with_flags(buf)?;
    let (y, neg_y) = AffineG1::get_ys_from_x_unchecked(x).ok_or(Groth16Error::InvalidPoint)?;
    let mut final_y = y;
    if y.cmp(&neg_y) == Ordering::Greater {
        if flag == Flag::Positive {
            final_y = -y;
        }
    } else if flag == Flag::Negative {
        final_y = -y;
    }
    Ok(AffineG1::new_unchecked(x, final_y))
}

fn compressed_g2(buf: &[u8]) -> Result<AffineG2, Groth16Error> {
    if buf.len() != 64 {
        return Err(Groth16Error::InvalidData);
    }
    let (x1, flag) = deserialize_with_flags(&buf[..32])?;
    let x0 = Fq::from_be_bytes_mod_order(&buf[32..64]).map_err(|_| Groth16Error::InvalidData)?;
    let x = Fq2::new(x0, x1);
    if flag == Flag::Infinity {
        return Ok(AffineG2::zero());
    }
    let (y, neg_y) = AffineG2::get_ys_from_x_unchecked(x).ok_or(Groth16Error::InvalidPoint)?;
    match flag {
        Flag::Positive => Ok(AffineG2::new_unchecked(x, y)),
        Flag::Negative => Ok(AffineG2::new_unchecked(x, neg_y)),
        Flag::Infinity => Err(Groth16Error::InvalidPoint),
    }
}

/// Proof points (attacker-supplied) are fully checked by `AffineG1::new` / `AffineG2::new`.
fn uncompressed_g1(buf: &[u8]) -> Result<AffineG1, Groth16Error> {
    let x = Fq::from_slice(&buf[..32]).map_err(|_| Groth16Error::InvalidData)?;
    let y = Fq::from_slice(&buf[32..64]).map_err(|_| Groth16Error::InvalidData)?;
    AffineG1::new(x, y).map_err(|_| Groth16Error::InvalidPoint)
}

fn uncompressed_g2(buf: &[u8]) -> Result<AffineG2, Groth16Error> {
    let x1 = Fq::from_slice(&buf[..32]).map_err(|_| Groth16Error::InvalidData)?;
    let x0 = Fq::from_slice(&buf[32..64]).map_err(|_| Groth16Error::InvalidData)?;
    let y1 = Fq::from_slice(&buf[64..96]).map_err(|_| Groth16Error::InvalidData)?;
    let y0 = Fq::from_slice(&buf[96..128]).map_err(|_| Groth16Error::InvalidData)?;
    AffineG2::new(Fq2::new(x0, x1), Fq2::new(y0, y1)).map_err(|_| Groth16Error::InvalidPoint)
}

fn hash_public_inputs(inputs: &[u8], hasher: fn(&[u8]) -> [u8; 32]) -> [u8; 32] {
    let mut h = hasher(inputs);
    // Groth16 works over a 254-bit field: clear the top 3 bits.
    h[0] &= 0x1F;
    h
}

fn sha256_hash(inputs: &[u8]) -> [u8; 32] {
    Sha256::digest(inputs).into()
}

fn blake3_hash(inputs: &[u8]) -> [u8; 32] {
    *blake3::hash(inputs).as_bytes()
}

fn decode_sp1_vkey_hash(s: &str) -> Result<[u8; 32], Groth16Error> {
    let hex_part = s
        .strip_prefix("0x")
        .ok_or(Groth16Error::InvalidProgramVkeyHash)?;
    let bytes = hex::decode(hex_part).map_err(|_| Groth16Error::InvalidProgramVkeyHash)?;
    bytes
        .try_into()
        .map_err(|_| Groth16Error::InvalidProgramVkeyHash)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn vk_root_matches_sp1() {
        assert_eq!(VK_ROOT, *sp1_verifier::VK_ROOT_BYTES);
    }

    #[test]
    fn groth16_vk_matches_sp1() {
        assert_eq!(GROTH16_VK_BYTES, *sp1_verifier::GROTH16_VK_BYTES);
    }

    #[test]
    fn verifying_key_loads() {
        let vk = load_verifying_key(GROTH16_VK_BYTES).unwrap();
        // SP1 v6 Groth16 has 5 public signals, so 6 K points.
        assert_eq!(vk.k.len(), 6);
    }

    fn proof_with_prefix(body: &[u8]) -> Vec<u8> {
        let mut p = Sha256::digest(GROTH16_VK_BYTES)[..4].to_vec();
        p.extend_from_slice(&[0u8; 32]); // exit code
        p.extend_from_slice(&VK_ROOT);
        p.extend_from_slice(&[0u8; 32]); // nonce
        p.extend_from_slice(body);
        p
    }

    const VKEY: &str = "0x00aa000000000000000000000000000000000000000000000000000000000000";

    #[test]
    fn rejects_wrong_vk_prefix() {
        let mut p = proof_with_prefix(&[0u8; 256]);
        p[0] ^= 0xff;
        assert_eq!(
            verify_sp1_groth16(&p, b"x", VKEY),
            Err(Groth16Error::Groth16VkeyHashMismatch)
        );
    }

    #[test]
    fn rejects_wrong_vk_root() {
        let mut p = proof_with_prefix(&[0u8; 256]);
        p[4 + 32] ^= 0x01;
        assert_eq!(
            verify_sp1_groth16(&p, b"x", VKEY),
            Err(Groth16Error::VkeyRootMismatch)
        );
    }

    #[test]
    fn rejects_nonzero_exit_code() {
        let mut p = proof_with_prefix(&[0u8; 256]);
        p[4 + 31] = 1;
        assert_eq!(
            verify_sp1_groth16(&p, b"x", VKEY),
            Err(Groth16Error::ExitCodeMismatch)
        );
    }

    #[test]
    fn rejects_garbage_points() {
        let p = proof_with_prefix(&[7u8; 256]);
        assert!(verify_sp1_groth16(&p, b"x", VKEY).is_err());
    }

    #[test]
    fn agrees_with_sp1_verifier_on_garbage() {
        let p = proof_with_prefix(&[7u8; 256]);
        let ours = verify_sp1_groth16(&p, b"x", VKEY).is_ok();
        let theirs =
            sp1_verifier::Groth16Verifier::verify(&p, b"x", VKEY, *sp1_verifier::GROTH16_VK_BYTES)
                .is_ok();
        assert_eq!(ours, theirs);
    }

    /// Real-proof check. Drop a ProofPass proof JSON (with `raw_sp1_proof_hex`,
    /// `program_vkey_hash` and `public_inputs`) at `tests/fixtures/stellar_pharmacist_proof.json`
    /// to run it; skipped otherwise.
    #[test]
    fn verifies_real_proof_fixture_if_present() {
        let path = concat!(
            env!("CARGO_MANIFEST_DIR"),
            "/tests/fixtures/stellar_pharmacist_proof.json"
        );
        let Ok(text) = std::fs::read_to_string(path) else {
            eprintln!("no real proof fixture at {path}; skipping");
            return;
        };
        let v: serde_json_like::Value = serde_json_like::parse(&text);
        let raw = hex::decode(v.str("raw_sp1_proof_hex").trim_start_matches("0x")).unwrap();
        let vkey = v.str("program_vkey_hash");
        let pv = v.public_values_108();

        assert!(
            verify_sp1_groth16(&raw, &pv, &vkey).is_ok(),
            "ours rejected a real proof"
        );
        assert!(sp1_verifier::Groth16Verifier::verify(
            &raw,
            &pv,
            &vkey,
            *sp1_verifier::GROTH16_VK_BYTES
        )
        .is_ok());

        // Tampering with any public byte must break it.
        let mut bad = pv.clone();
        bad[0] ^= 1;
        assert!(verify_sp1_groth16(&raw, &bad, &vkey).is_err());
    }

    /// Tiny JSON helper so tests don't need serde_json.
    mod serde_json_like {
        use serde::Deserialize;

        #[derive(Deserialize)]
        pub struct PublicInputs {
            pub wallet_hash: String,
            pub policy_id: u32,
            pub issuer_hash: String,
            pub nullifier: String,
            pub doc_timestamp: u64,
        }

        #[derive(Deserialize)]
        pub struct Value {
            pub raw_sp1_proof_hex: String,
            pub program_vkey_hash: String,
            pub public_inputs: PublicInputs,
        }

        pub fn parse(s: &str) -> Value {
            serde_json_wasm::from_str(s).expect("proof.json")
        }

        fn h(s: &str) -> Vec<u8> {
            hex::decode(s.trim_start_matches("0x")).unwrap()
        }

        impl Value {
            pub fn str(&self, k: &str) -> String {
                match k {
                    "raw_sp1_proof_hex" => self.raw_sp1_proof_hex.clone(),
                    "program_vkey_hash" => self.program_vkey_hash.clone(),
                    _ => unreachable!(),
                }
            }
            pub fn public_values_108(&self) -> Vec<u8> {
                let p = &self.public_inputs;
                let mut out = Vec::with_capacity(108);
                out.extend(h(&p.wallet_hash));
                out.extend(p.policy_id.to_le_bytes());
                out.extend(h(&p.issuer_hash));
                out.extend(h(&p.nullifier));
                out.extend(p.doc_timestamp.to_le_bytes());
                assert_eq!(out.len(), 108);
                out
            }
        }
    }
}
