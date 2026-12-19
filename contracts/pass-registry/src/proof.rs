//! The ProofPass proof's public output, and proof checking.
//!
//! The SP1 proving program is unchanged from the Stellar version. It commits
//! 108 public bytes:
//!   [0..32]    wallet_hash   : binds the proof to the wallet that may use it
//!   [32..36]   policy_id     : u32 little-endian
//!   [36..68]   issuer_hash   : sha256 of the document signer's certificate
//!   [68..100]  nullifier     : sha256 of the document's signature (one per document)
//!   [100..108] doc_timestamp : u64 little-endian, signed signing time (Unix seconds)

use cosmwasm_std::Binary;
use sha2::{Digest, Sha256};

use crate::error::ContractError;

pub const PUBLIC_VALUES_LEN: usize = 108;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PublicValues {
    pub wallet_hash: [u8; 32],
    pub policy_id: u32,
    pub issuer_hash: [u8; 32],
    pub nullifier: [u8; 32],
    pub doc_timestamp: u64,
}

impl PublicValues {
    pub fn parse(bytes: &[u8]) -> Result<Self, ContractError> {
        if bytes.len() != PUBLIC_VALUES_LEN {
            return Err(ContractError::InvalidPublicValuesLength { len: bytes.len() });
        }
        let mut wallet_hash = [0u8; 32];
        let mut issuer_hash = [0u8; 32];
        let mut nullifier = [0u8; 32];
        wallet_hash.copy_from_slice(&bytes[0..32]);
        issuer_hash.copy_from_slice(&bytes[36..68]);
        nullifier.copy_from_slice(&bytes[68..100]);
        let policy_id = u32::from_le_bytes(bytes[32..36].try_into().unwrap());
        let doc_timestamp = u64::from_le_bytes(bytes[100..108].try_into().unwrap());
        Ok(Self {
            wallet_hash,
            policy_id,
            issuer_hash,
            nullifier,
            doc_timestamp,
        })
    }
}

/// On ME Network a proof is bound to the sender's address as
/// `sha256(bech32 address string)`. The prover computes the same value
/// off-chain and passes it in as `wallet_hash`.
pub fn me_wallet_hash(address: &str) -> [u8; 32] {
    Sha256::digest(address.as_bytes()).into()
}

/// Check an SP1 Groth16 proof against the program vkey hash and the 108
/// public bytes.
///
/// Not wired up yet: this returns an error, so no Pass can be issued until
/// real proof checking lands in the next commit.
pub fn verify_sp1_groth16(
    _proof: &Binary,
    _public_values: &[u8],
    _program_vkey_hash: &str,
) -> Result<(), ContractError> {
    Err(ContractError::ProofVerificationUnavailable {})
}

pub fn parse_hex32(field: &str, value: &str) -> Result<[u8; 32], ContractError> {
    let trimmed = value.strip_prefix("0x").unwrap_or(value);
    let bytes = hex::decode(trimmed).map_err(|_| ContractError::InvalidHex32 {
        field: field.to_string(),
    })?;
    bytes.try_into().map_err(|_| ContractError::InvalidHex32 {
        field: field.to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_108_byte_layout() {
        let mut b = [0u8; 108];
        b[0..32].copy_from_slice(&[1u8; 32]);
        b[32..36].copy_from_slice(&7u32.to_le_bytes());
        b[36..68].copy_from_slice(&[2u8; 32]);
        b[68..100].copy_from_slice(&[3u8; 32]);
        b[100..108].copy_from_slice(&1_700_000_000u64.to_le_bytes());
        let pv = PublicValues::parse(&b).unwrap();
        assert_eq!(pv.wallet_hash, [1u8; 32]);
        assert_eq!(pv.policy_id, 7);
        assert_eq!(pv.issuer_hash, [2u8; 32]);
        assert_eq!(pv.nullifier, [3u8; 32]);
        assert_eq!(pv.doc_timestamp, 1_700_000_000);
    }

    #[test]
    fn rejects_wrong_length() {
        assert!(PublicValues::parse(&[0u8; 100]).is_err());
    }
}
