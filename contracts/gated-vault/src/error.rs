use cosmwasm_std::{StdError, Uint128};
use thiserror::Error;

#[derive(Error, Debug, PartialEq)]
pub enum ContractError {
    #[error("{0}")]
    Std(#[from] StdError),

    #[error("not eligible to deposit: {reason}")]
    NotEligible { reason: String },

    #[error("send exactly one coin, in {denom}")]
    WrongFunds { denom: String },

    #[error("deposit amount must be more than zero")]
    ZeroAmount {},

    #[error("not enough balance: have {balance}, asked for {requested}")]
    InsufficientBalance {
        balance: Uint128,
        requested: Uint128,
    },
}
