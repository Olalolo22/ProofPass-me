use cosmwasm_schema::{cw_serde, QueryResponses};
use cosmwasm_std::Uint128;

#[cw_serde]
pub struct InstantiateMsg {
    /// Display name, e.g. "Demo Treasury Fund (accredited investors only)".
    pub name: String,
    /// Address of the ProofPass Pass registry.
    pub registry: String,
    /// Which Pass this vault requires, e.g. 1 = accredited investor.
    pub policy_id: u32,
    /// Coin the vault accepts, e.g. "umec".
    pub denom: String,
}

#[cw_serde]
pub enum ExecuteMsg {
    /// Deposit the attached coins. Requires a valid Pass.
    Deposit {},
    /// Withdraw your own coins. Always allowed.
    Withdraw { amount: Uint128 },
}

#[cw_serde]
#[derive(QueryResponses)]
pub enum QueryMsg {
    #[returns(ConfigResponse)]
    Config {},
    #[returns(BalanceResponse)]
    Balance { address: String },
    /// Would a deposit from this address be accepted right now, and if not, why?
    #[returns(CanDepositResponse)]
    CanDeposit { address: String },
}

#[cw_serde]
pub struct ConfigResponse {
    pub name: String,
    pub registry: String,
    pub policy_id: u32,
    pub denom: String,
    pub total_deposits: Uint128,
}

#[cw_serde]
pub struct BalanceResponse {
    pub balance: Uint128,
}

#[cw_serde]
pub struct CanDepositResponse {
    pub allowed: bool,
    pub did: Option<String>,
    pub reason: Option<String>,
}

/// The registry messages the vault uses, copied from `pass-registry` so the
/// vault doesn't pull the registry's proof-checking code into its build.
/// Must match `pass_registry::msg` exactly.
pub mod registry {
    use cosmwasm_schema::cw_serde;

    #[cw_serde]
    pub enum QueryMsg {
        IsEligible { address: String, policy_id: u32 },
    }

    #[cw_serde]
    pub struct EligibilityResponse {
        pub eligible: bool,
        pub did: Option<String>,
        pub expires_at: Option<u64>,
        pub reason: Option<String>,
    }
}
