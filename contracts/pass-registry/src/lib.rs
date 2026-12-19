//! ProofPass Pass registry for ME Network.
//!
//! A user proves (with the existing ProofPass SP1 program) that a digitally signed
//! document meets a policy, e.g. "accredited investor". This contract checks that
//! proof, checks the sender's ME ID live on ME Hub, and records a Pass against the
//! ME ID (not the wallet). Apps then ask one question: "is this address eligible?"

pub mod contract;
pub mod error;
pub mod groth16;
pub mod me_id;
pub mod msg;
pub mod proof;
pub mod state;

pub use crate::error::ContractError;
