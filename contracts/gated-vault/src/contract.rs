#[cfg(not(feature = "library"))]
use cosmwasm_std::entry_point;
use cosmwasm_std::{
    coins, to_json_binary, BankMsg, Binary, Deps, DepsMut, Env, MessageInfo, Response, StdResult,
    Uint128,
};
use cw2::set_contract_version;

use crate::error::ContractError;
use crate::msg::registry::{EligibilityResponse, QueryMsg as RegistryQuery};
use crate::msg::{
    BalanceResponse, CanDepositResponse, ConfigResponse, ExecuteMsg, InstantiateMsg, QueryMsg,
};
use crate::state::{Config, BALANCES, CONFIG, TOTAL};

const CONTRACT_NAME: &str = "crates.io:proofpass-gated-vault";
const CONTRACT_VERSION: &str = env!("CARGO_PKG_VERSION");

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    _info: MessageInfo,
    msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    set_contract_version(deps.storage, CONTRACT_NAME, CONTRACT_VERSION)?;
    let registry = deps.api.addr_validate(&msg.registry)?;
    CONFIG.save(
        deps.storage,
        &Config {
            name: msg.name.clone(),
            registry: registry.clone(),
            policy_id: msg.policy_id,
            denom: msg.denom.clone(),
        },
    )?;
    TOTAL.save(deps.storage, &Uint128::zero())?;
    Ok(Response::new()
        .add_attribute("action", "instantiate")
        .add_attribute("name", msg.name)
        .add_attribute("registry", registry)
        .add_attribute("policy_id", msg.policy_id.to_string()))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::Deposit {} => deposit(deps, info),
        ExecuteMsg::Withdraw { amount } => withdraw(deps, info, amount),
    }
}

fn deposit(deps: DepsMut, info: MessageInfo) -> Result<Response, ContractError> {
    let config = CONFIG.load(deps.storage)?;

    // Exactly one coin, in the vault's denom.
    let amount = match info.funds.as_slice() {
        [coin] if coin.denom == config.denom => coin.amount,
        _ => {
            return Err(ContractError::WrongFunds {
                denom: config.denom,
            })
        }
    };
    if amount.is_zero() {
        return Err(ContractError::ZeroAmount {});
    }

    // The one question: does the sender's ME ID hold a valid Pass?
    let eligibility = check_eligibility(deps.as_ref(), &config, info.sender.as_str())?;
    if !eligibility.eligible {
        return Err(ContractError::NotEligible {
            reason: eligibility
                .reason
                .unwrap_or_else(|| "no valid Pass".to_string()),
        });
    }

    BALANCES.update(deps.storage, &info.sender, |b| -> StdResult<_> {
        Ok(b.unwrap_or_default() + amount)
    })?;
    TOTAL.update(deps.storage, |t| -> StdResult<_> { Ok(t + amount) })?;

    Ok(Response::new()
        .add_attribute("action", "deposit")
        .add_attribute("depositor", info.sender)
        .add_attribute("did", eligibility.did.unwrap_or_default())
        .add_attribute("amount", amount))
}

fn withdraw(deps: DepsMut, info: MessageInfo, amount: Uint128) -> Result<Response, ContractError> {
    let config = CONFIG.load(deps.storage)?;
    let balance = BALANCES
        .may_load(deps.storage, &info.sender)?
        .unwrap_or_default();
    if amount.is_zero() {
        return Err(ContractError::ZeroAmount {});
    }
    if amount > balance {
        return Err(ContractError::InsufficientBalance {
            balance,
            requested: amount,
        });
    }

    BALANCES.save(deps.storage, &info.sender, &(balance - amount))?;
    TOTAL.update(deps.storage, |t| -> StdResult<_> { Ok(t - amount) })?;

    Ok(Response::new()
        .add_message(BankMsg::Send {
            to_address: info.sender.to_string(),
            amount: coins(amount.u128(), config.denom),
        })
        .add_attribute("action", "withdraw")
        .add_attribute("depositor", info.sender)
        .add_attribute("amount", amount))
}

fn check_eligibility(deps: Deps, config: &Config, address: &str) -> StdResult<EligibilityResponse> {
    deps.querier.query_wasm_smart(
        config.registry.to_string(),
        &RegistryQuery::IsEligible {
            address: address.to_string(),
            policy_id: config.policy_id,
        },
    )
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, _env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::Config {} => {
            let c = CONFIG.load(deps.storage)?;
            to_json_binary(&ConfigResponse {
                name: c.name,
                registry: c.registry.to_string(),
                policy_id: c.policy_id,
                denom: c.denom,
                total_deposits: TOTAL.load(deps.storage)?,
            })
        }
        QueryMsg::Balance { address } => {
            let addr = deps.api.addr_validate(&address)?;
            to_json_binary(&BalanceResponse {
                balance: BALANCES.may_load(deps.storage, &addr)?.unwrap_or_default(),
            })
        }
        QueryMsg::CanDeposit { address } => {
            let c = CONFIG.load(deps.storage)?;
            let e = check_eligibility(deps, &c, &address)?;
            to_json_binary(&CanDepositResponse {
                allowed: e.eligible,
                did: e.did,
                reason: e.reason,
            })
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use cosmwasm_std::testing::{
        mock_dependencies, mock_env, mock_info, MockApi, MockQuerier, MockStorage,
    };
    use cosmwasm_std::{
        from_json, to_json_binary, Coin, ContractResult, CosmosMsg, OwnedDeps, SystemResult,
        WasmQuery,
    };

    const REGISTRY: &str = "registry";
    const ALICE: &str = "alice"; // has a valid Pass
    const BOB: &str = "bob"; // doesn't

    fn setup() -> OwnedDeps<MockStorage, MockApi, MockQuerier> {
        let mut deps = mock_dependencies();
        deps.querier.update_wasm(|q| match q {
            WasmQuery::Smart { contract_addr, msg } if contract_addr == REGISTRY => {
                let RegistryQuery::IsEligible { address, .. } = from_json(msg).unwrap();
                let resp = if address == ALICE {
                    EligibilityResponse {
                        eligible: true,
                        did: Some("did:me:alice".into()),
                        expires_at: Some(2_000_000_000),
                        reason: None,
                    }
                } else {
                    EligibilityResponse {
                        eligible: false,
                        did: Some("did:me:bob".into()),
                        expires_at: None,
                        reason: Some("no Pass for this ME ID".into()),
                    }
                };
                SystemResult::Ok(ContractResult::Ok(to_json_binary(&resp).unwrap()))
            }
            _ => panic!("unexpected query"),
        });
        instantiate(
            deps.as_mut(),
            mock_env(),
            mock_info("deployer", &[]),
            InstantiateMsg {
                name: "Demo Treasury Fund".into(),
                registry: REGISTRY.into(),
                policy_id: 1,
                denom: "umec".into(),
            },
        )
        .unwrap();
        deps
    }

    fn umec(n: u128) -> Vec<Coin> {
        coins(n, "umec")
    }

    #[test]
    fn pass_holder_can_deposit_and_withdraw() {
        let mut deps = setup();
        execute(
            deps.as_mut(),
            mock_env(),
            mock_info(ALICE, &umec(500)),
            ExecuteMsg::Deposit {},
        )
        .unwrap();
        let bal: BalanceResponse = from_json(
            query(
                deps.as_ref(),
                mock_env(),
                QueryMsg::Balance {
                    address: ALICE.into(),
                },
            )
            .unwrap(),
        )
        .unwrap();
        assert_eq!(bal.balance, Uint128::new(500));

        let res = execute(
            deps.as_mut(),
            mock_env(),
            mock_info(ALICE, &[]),
            ExecuteMsg::Withdraw {
                amount: Uint128::new(200),
            },
        )
        .unwrap();
        assert_eq!(
            res.messages[0].msg,
            CosmosMsg::Bank(BankMsg::Send {
                to_address: ALICE.into(),
                amount: umec(200)
            })
        );
    }

    #[test]
    fn no_pass_means_no_deposit_with_reason() {
        let mut deps = setup();
        let err = execute(
            deps.as_mut(),
            mock_env(),
            mock_info(BOB, &umec(500)),
            ExecuteMsg::Deposit {},
        )
        .unwrap_err();
        assert_eq!(
            err,
            ContractError::NotEligible {
                reason: "no Pass for this ME ID".into()
            }
        );
    }

    #[test]
    fn rejects_wrong_coin() {
        let mut deps = setup();
        let err = execute(
            deps.as_mut(),
            mock_env(),
            mock_info(ALICE, &coins(500, "uatom")),
            ExecuteMsg::Deposit {},
        )
        .unwrap_err();
        assert_eq!(
            err,
            ContractError::WrongFunds {
                denom: "umec".into()
            }
        );
    }

    #[test]
    fn cannot_withdraw_more_than_balance() {
        let mut deps = setup();
        execute(
            deps.as_mut(),
            mock_env(),
            mock_info(ALICE, &umec(100)),
            ExecuteMsg::Deposit {},
        )
        .unwrap();
        let err = execute(
            deps.as_mut(),
            mock_env(),
            mock_info(ALICE, &[]),
            ExecuteMsg::Withdraw {
                amount: Uint128::new(101),
            },
        )
        .unwrap_err();
        assert!(matches!(err, ContractError::InsufficientBalance { .. }));
    }

    #[test]
    fn can_deposit_query_explains_why_not() {
        let deps = setup();
        let r: CanDepositResponse = from_json(
            query(
                deps.as_ref(),
                mock_env(),
                QueryMsg::CanDeposit {
                    address: BOB.into(),
                },
            )
            .unwrap(),
        )
        .unwrap();
        assert!(!r.allowed);
        assert_eq!(r.reason.as_deref(), Some("no Pass for this ME ID"));
    }

    #[test]
    fn registry_query_wire_format_matches_registry() {
        // Must match pass_registry::msg::QueryMsg::IsEligible on the wire.
        let json = cosmwasm_std::to_json_string(&RegistryQuery::IsEligible {
            address: "me1abc".into(),
            policy_id: 1,
        })
        .unwrap();
        assert_eq!(
            json,
            r#"{"is_eligible":{"address":"me1abc","policy_id":1}}"#
        );
    }
}
