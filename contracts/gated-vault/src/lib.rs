//! Demo gated vault for ME Network.
//!
//! A stand-in for a regulated fund (think a tokenized Treasury fund that only
//! accredited investors may enter). Deposits are only accepted from addresses
//! whose ME ID holds a valid ProofPass Pass for the vault's policy. The vault
//! asks the Pass registry one question per deposit: "is this address eligible?"
//!
//! Withdrawals are always allowed. If a Pass expires or is revoked, the holder
//! can't add more money, but can always take their own money out.

pub mod contract;
pub mod error;
pub mod msg;
pub mod state;

pub use crate::error::ContractError;
