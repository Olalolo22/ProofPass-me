use cosmwasm_std::StdError;
use thiserror::Error;

#[derive(Error, Debug, PartialEq)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),

    #[error("unauthorized: only the admin can do this")]
    Unauthorized {},

    #[error("invalid hex for {field}: expected 32 bytes")]
    InvalidHex32 { field: String },

    #[error("public values must be exactly 108 bytes, got {len}")]
    InvalidPublicValuesLength { len: usize },

    #[error("proof is bound to a different wallet than the sender")]
    WalletMismatch {},

    #[error("sender {address} has no ME ID")]
    NoMeId { address: String },

    #[error("ME ID {did} is not active")]
    MeIdInactive { did: String },

    #[error("ME ID {did} has KYC level {level}, need {required}")]
    KycTooLow { did: String, level: u32, required: u32 },

    #[error("could not read ME ID for {address}: {reason}")]
    MeIdQueryFailed { address: String, reason: String },

    #[error("policy {policy_id} not found")]
    PolicyNotFound { policy_id: u32 },

    #[error("policy {policy_id} is inactive")]
    PolicyInactive { policy_id: u32 },

    #[error("document signer is not an approved issuer for policy {policy_id}")]
    IssuerNotApproved { policy_id: u32 },

    #[error("this document has already been used to issue a Pass")]
    NullifierAlreadyUsed {},

    #[error("document timestamp is in the future")]
    InvalidDocumentTimestamp {},

    #[error("document is too old for this policy")]
    DocumentExpired {},

    #[error("Pass for this ME ID and policy is revoked")]
    PassRevoked {},

    #[error("no Pass found for this ME ID and policy")]
    PassNotFound {},

    #[error("invalid zero-knowledge proof")]
    InvalidProof {},

    #[error("proof verification is not available in this build")]
    ProofVerificationUnavailable {},
}
