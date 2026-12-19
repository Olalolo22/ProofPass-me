use cosmwasm_schema::cw_serde;
use cosmwasm_std::Addr;
use cw_storage_plus::{Item, Map};

#[cw_serde]
pub struct Config {
    pub admin: Addr,
    /// SP1 program vkey hash, 0x-prefixed lowercase hex.
    pub program_vkey_hash: String,
    pub min_kyc_level: u32,
}

#[cw_serde]
pub struct Policy {
    pub active: bool,
    /// Pass lifetime, counted from the document's signing time.
    pub validity_secs: u64,
}

/// What we keep on-chain about a Pass. Deliberately minimal: no document
/// details, no issuer, no nullifier.
#[cw_serde]
pub struct Pass {
    pub issued_at: u64,
    pub expires_at: u64,
    pub revoked: bool,
}

pub const CONFIG: Item<Config> = Item::new("config");
pub const POLICIES: Map<u32, Policy> = Map::new("policies");
/// (policy_id, issuer_hash) -> approved
pub const APPROVED_ISSUERS: Map<(u32, &[u8]), bool> = Map::new("approved_issuers");
/// Document nullifier -> ME ID that used it. One signed document, one Pass, ever.
pub const NULLIFIERS: Map<&[u8], String> = Map::new("nullifiers");
/// (ME ID, policy_id) -> Pass
pub const PASSES: Map<(&str, u32), Pass> = Map::new("passes");
