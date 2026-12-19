use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::Binary;

#[cw_serde]
pub struct InstantiateMsg {
    /// Admin who manages policies and approved issuers. Defaults to the sender.
    pub admin: Option<String>,
    /// SP1 program verifying key hash (0x-prefixed hex, 32 bytes). Same ProofPass
    /// proving program as the Stellar version.
    pub program_vkey_hash: String,
    /// Minimum ME ID KYC level required to receive a Pass (e.g. 2 on testnet).
    pub min_kyc_level: u32,
}

#[cw_serde]
pub enum ExecuteMsg {
    /// Turn a policy on/off and set how long a Pass lasts, counted from the
    /// date the document was signed.
    SetPolicy {
        policy_id: u32,
        active: bool,
        validity_secs: u64,
    },
    /// Approve (or remove) a document signer for a policy. `issuer_hash` is the
    /// sha256 of the signer's certificate, as output by the proof (hex, 32 bytes).
    SetApprovedIssuer {
        policy_id: u32,
        issuer_hash: String,
        approved: bool,
    },
    /// Submit a ProofPass proof. On success, a Pass is recorded against the
    /// sender's ME ID.
    IssuePass {
        /// SP1 Groth16 proof bytes.
        proof: Binary,
        /// The 108 public bytes the proof commits to.
        public_values: Binary,
    },
    /// Admin: revoke a Pass. It stays revoked until reinstated.
    RevokePass {
        did: String,
        policy_id: u32,
    },
    /// Admin: reinstate a revoked Pass.
    ReinstatePass {
        did: String,
        policy_id: u32,
    },
    UpdateAdmin {
        admin: String,
    },
    UpdateProgramVkey {
        program_vkey_hash: String,
    },
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(ConfigResponse)]
    Config {},
    #[returns(Option<PolicyResponse>)]
    Policy { policy_id: u32 },
    /// The Pass stored for an ME ID, if any.
    #[returns(Option<PassResponse>)]
    Pass { did: String, policy_id: u32 },
    /// The one call apps need: is this address eligible right now? Checks the
    /// address's ME ID live, so a suspended ME ID fails straight away.
    #[returns(EligibilityResponse)]
    IsEligible { address: String, policy_id: u32 },
    #[returns(bool)]
    IsIssuerApproved { policy_id: u32, issuer_hash: String },
    #[returns(bool)]
    IsNullifierUsed { nullifier: String },
}

#[cw_serde]
pub struct ConfigResponse {
    pub admin: String,
    pub program_vkey_hash: String,
    pub min_kyc_level: u32,
}

#[cw_serde]
pub struct PolicyResponse {
    pub policy_id: u32,
    pub active: bool,
    pub validity_secs: u64,
}

#[cw_serde]
pub struct PassResponse {
    pub did: String,
    pub policy_id: u32,
    pub issued_at: u64,
    pub expires_at: u64,
    pub revoked: bool,
}

#[cw_serde]
pub struct EligibilityResponse {
    pub eligible: bool,
    /// The address's ME ID, if it has one.
    pub did: Option<String>,
    pub expires_at: Option<u64>,
    /// Why not eligible, in plain words. None when eligible.
    pub reason: Option<String>,
}
