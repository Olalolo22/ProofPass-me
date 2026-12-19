#[cfg(not(feature = "library"))]
use cosmwasm_std::entry_point;
use cosmwasm_std::{to_json_binary, Binary, Deps, DepsMut, Env, MessageInfo, Response, StdResult};
use cw2::set_contract_version;

use crate::error::ContractError;
use crate::me_id::{query_me_id, MeId};
use crate::msg::{
    ConfigResponse, EligibilityResponse, ExecuteMsg, InstantiateMsg, PassResponse, PolicyResponse,
    QueryMsg,
};
use crate::proof::{me_wallet_hash, parse_hex32, verify_sp1_groth16, PublicValues};
use crate::state::{Config, Pass, Policy, APPROVED_ISSUERS, CONFIG, NULLIFIERS, PASSES, POLICIES};

const CONTRACT_NAME: &str = "crates.io:proofpass-pass-registry";
const CONTRACT_VERSION: &str = env!("CARGO_PKG_VERSION");

/// A document may be timestamped slightly ahead of block time (clock drift).
pub const MAX_FUTURE_SKEW_SECS: u64 = 300;

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn instantiate(
    deps: DepsMut,
    _env: Env,
    info: MessageInfo,
    msg: InstantiateMsg,
) -> Result<Response, ContractError> {
    set_contract_version(deps.storage, CONTRACT_NAME, CONTRACT_VERSION)?;
    let admin = match msg.admin {
        Some(a) => deps.api.addr_validate(&a)?,
        None => info.sender,
    };
    let program_vkey_hash = normalise_hex32("program_vkey_hash", &msg.program_vkey_hash)?;
    CONFIG.save(
        deps.storage,
        &Config {
            admin: admin.clone(),
            program_vkey_hash,
            min_kyc_level: msg.min_kyc_level,
        },
    )?;
    Ok(Response::new()
        .add_attribute("action", "instantiate")
        .add_attribute("admin", admin)
        .add_attribute("min_kyc_level", msg.min_kyc_level.to_string()))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn execute(
    deps: DepsMut,
    env: Env,
    info: MessageInfo,
    msg: ExecuteMsg,
) -> Result<Response, ContractError> {
    match msg {
        ExecuteMsg::SetPolicy {
            policy_id,
            active,
            validity_secs,
        } => {
            only_admin(deps.as_ref(), &info)?;
            POLICIES.save(
                deps.storage,
                policy_id,
                &Policy {
                    active,
                    validity_secs,
                },
            )?;
            Ok(Response::new()
                .add_attribute("action", "set_policy")
                .add_attribute("policy_id", policy_id.to_string())
                .add_attribute("active", active.to_string()))
        }
        ExecuteMsg::SetApprovedIssuer {
            policy_id,
            issuer_hash,
            approved,
        } => {
            only_admin(deps.as_ref(), &info)?;
            let hash = parse_hex32("issuer_hash", &issuer_hash)?;
            if approved {
                APPROVED_ISSUERS.save(deps.storage, (policy_id, &hash), &true)?;
            } else {
                APPROVED_ISSUERS.remove(deps.storage, (policy_id, &hash));
            }
            Ok(Response::new()
                .add_attribute("action", "set_approved_issuer")
                .add_attribute("policy_id", policy_id.to_string())
                .add_attribute("approved", approved.to_string()))
        }
        ExecuteMsg::IssuePass {
            proof,
            public_values,
        } => issue_pass(deps, env, info, proof, public_values),
        ExecuteMsg::RevokePass { did, policy_id } => {
            only_admin(deps.as_ref(), &info)?;
            set_revoked(deps, &did, policy_id, true)
        }
        ExecuteMsg::ReinstatePass { did, policy_id } => {
            only_admin(deps.as_ref(), &info)?;
            set_revoked(deps, &did, policy_id, false)
        }
        ExecuteMsg::UpdateAdmin { admin } => {
            only_admin(deps.as_ref(), &info)?;
            let admin = deps.api.addr_validate(&admin)?;
            CONFIG.update(deps.storage, |mut c| -> StdResult<_> {
                c.admin = admin.clone();
                Ok(c)
            })?;
            Ok(Response::new()
                .add_attribute("action", "update_admin")
                .add_attribute("admin", admin))
        }
        ExecuteMsg::UpdateProgramVkey { program_vkey_hash } => {
            only_admin(deps.as_ref(), &info)?;
            let vkey = normalise_hex32("program_vkey_hash", &program_vkey_hash)?;
            CONFIG.update(deps.storage, |mut c| -> StdResult<_> {
                c.program_vkey_hash = vkey;
                Ok(c)
            })?;
            Ok(Response::new().add_attribute("action", "update_program_vkey"))
        }
    }
}

/// Check a proof and record a Pass against the sender's ME ID. Mirrors the
/// Stellar gate's checks, in the same order, with the ME ID checks added.
fn issue_pass(
    deps: DepsMut,
    env: Env,
    info: MessageInfo,
    proof: Binary,
    public_values: Binary,
) -> Result<Response, ContractError> {
    let config = CONFIG.load(deps.storage)?;
    let pv = PublicValues::parse(public_values.as_slice())?;
    let sender = info.sender.to_string();

    // 1. The proof must be bound to the sender, so nobody else can use it.
    if pv.wallet_hash != me_wallet_hash(&sender) {
        return Err(ContractError::WalletMismatch {});
    }

    // 2. The sender must have a live, verified ME ID.
    let me_id = require_eligible_me_id(deps.as_ref(), &sender, config.min_kyc_level)?;

    // 3. A revoked Pass stays revoked until the admin reinstates it.
    if let Some(existing) = PASSES.may_load(deps.storage, (&me_id.did, pv.policy_id))? {
        if existing.revoked {
            return Err(ContractError::PassRevoked {});
        }
    }

    // 4. The policy must exist and be switched on.
    let policy =
        POLICIES
            .may_load(deps.storage, pv.policy_id)?
            .ok_or(ContractError::PolicyNotFound {
                policy_id: pv.policy_id,
            })?;
    if !policy.active {
        return Err(ContractError::PolicyInactive {
            policy_id: pv.policy_id,
        });
    }

    // 5. The document's signer must be approved for this policy.
    if !APPROVED_ISSUERS
        .may_load(deps.storage, (pv.policy_id, &pv.issuer_hash))?
        .unwrap_or(false)
    {
        return Err(ContractError::IssuerNotApproved {
            policy_id: pv.policy_id,
        });
    }

    // 6. One signed document, one Pass. It can't be reused for another ME ID.
    if NULLIFIERS.has(deps.storage, &pv.nullifier) {
        return Err(ContractError::NullifierAlreadyUsed {});
    }

    // 7. Freshness, anchored to the document's own signing date.
    let now = env.block.time.seconds();
    if pv.doc_timestamp > now.saturating_add(MAX_FUTURE_SKEW_SECS) {
        return Err(ContractError::InvalidDocumentTimestamp {});
    }
    let expires_at = pv.doc_timestamp.saturating_add(policy.validity_secs);
    if now >= expires_at {
        return Err(ContractError::DocumentExpired {});
    }

    // 8. The zero-knowledge proof itself.
    verify_sp1_groth16(&proof, public_values.as_slice(), &config.program_vkey_hash)?;

    // 9. Record the nullifier and the Pass.
    NULLIFIERS.save(deps.storage, &pv.nullifier, &me_id.did)?;
    PASSES.save(
        deps.storage,
        (&me_id.did, pv.policy_id),
        &Pass {
            issued_at: now,
            expires_at,
            revoked: false,
        },
    )?;

    Ok(Response::new()
        .add_attribute("action", "issue_pass")
        .add_attribute("did", me_id.did)
        .add_attribute("policy_id", pv.policy_id.to_string())
        .add_attribute("expires_at", expires_at.to_string()))
}

fn require_eligible_me_id(
    deps: Deps,
    address: &str,
    min_kyc_level: u32,
) -> Result<MeId, ContractError> {
    let me_id = query_me_id(deps, address)
        .map_err(|reason| ContractError::MeIdQueryFailed {
            address: address.to_string(),
            reason,
        })?
        .ok_or(ContractError::NoMeId {
            address: address.to_string(),
        })?;
    if !me_id.active {
        return Err(ContractError::MeIdInactive { did: me_id.did });
    }
    if me_id.kyc_level < min_kyc_level {
        return Err(ContractError::KycTooLow {
            did: me_id.did,
            level: me_id.kyc_level,
            required: min_kyc_level,
        });
    }
    Ok(me_id)
}

fn set_revoked(
    deps: DepsMut,
    did: &str,
    policy_id: u32,
    revoked: bool,
) -> Result<Response, ContractError> {
    let mut pass = PASSES
        .may_load(deps.storage, (did, policy_id))?
        .ok_or(ContractError::PassNotFound {})?;
    pass.revoked = revoked;
    PASSES.save(deps.storage, (did, policy_id), &pass)?;
    Ok(Response::new()
        .add_attribute(
            "action",
            if revoked {
                "revoke_pass"
            } else {
                "reinstate_pass"
            },
        )
        .add_attribute("did", did)
        .add_attribute("policy_id", policy_id.to_string()))
}

fn only_admin(deps: Deps, info: &MessageInfo) -> Result<(), ContractError> {
    if CONFIG.load(deps.storage)?.admin != info.sender {
        return Err(ContractError::Unauthorized {});
    }
    Ok(())
}

fn normalise_hex32(field: &str, value: &str) -> Result<String, ContractError> {
    Ok(format!("0x{}", hex::encode(parse_hex32(field, value)?)))
}

#[cfg_attr(not(feature = "library"), entry_point)]
pub fn query(deps: Deps, env: Env, msg: QueryMsg) -> StdResult<Binary> {
    match msg {
        QueryMsg::Config {} => {
            let c = CONFIG.load(deps.storage)?;
            to_json_binary(&ConfigResponse {
                admin: c.admin.to_string(),
                program_vkey_hash: c.program_vkey_hash,
                min_kyc_level: c.min_kyc_level,
            })
        }
        QueryMsg::Policy { policy_id } => to_json_binary(
            &POLICIES
                .may_load(deps.storage, policy_id)?
                .map(|p| PolicyResponse {
                    policy_id,
                    active: p.active,
                    validity_secs: p.validity_secs,
                }),
        ),
        QueryMsg::Pass { did, policy_id } => {
            to_json_binary(&PASSES.may_load(deps.storage, (&did, policy_id))?.map(|p| {
                PassResponse {
                    did: did.clone(),
                    policy_id,
                    issued_at: p.issued_at,
                    expires_at: p.expires_at,
                    revoked: p.revoked,
                }
            }))
        }
        QueryMsg::IsEligible { address, policy_id } => {
            to_json_binary(&is_eligible(deps, &env, &address, policy_id)?)
        }
        QueryMsg::IsIssuerApproved {
            policy_id,
            issuer_hash,
        } => {
            let approved = match parse_hex32("issuer_hash", &issuer_hash) {
                Ok(h) => APPROVED_ISSUERS
                    .may_load(deps.storage, (policy_id, &h))?
                    .unwrap_or(false),
                Err(_) => false,
            };
            to_json_binary(&approved)
        }
        QueryMsg::IsNullifierUsed { nullifier } => {
            let used = match parse_hex32("nullifier", &nullifier) {
                Ok(n) => NULLIFIERS.has(deps.storage, &n),
                Err(_) => false,
            };
            to_json_binary(&used)
        }
    }
}

/// Eligible = the address has a live, verified ME ID, that ME ID holds a
/// Pass for this policy, the Pass isn't revoked or expired, and the policy is on.
fn is_eligible(
    deps: Deps,
    env: &Env,
    address: &str,
    policy_id: u32,
) -> StdResult<EligibilityResponse> {
    let not = |did: Option<String>, reason: &str| EligibilityResponse {
        eligible: false,
        did,
        expires_at: None,
        reason: Some(reason.to_string()),
    };

    let config = CONFIG.load(deps.storage)?;
    let me_id = match require_eligible_me_id(deps, address, config.min_kyc_level) {
        Ok(id) => id,
        Err(e) => return Ok(not(None, &e.to_string())),
    };
    let did = Some(me_id.did.clone());

    match POLICIES.may_load(deps.storage, policy_id)? {
        Some(p) if p.active => {}
        Some(_) => return Ok(not(did, "policy is inactive")),
        None => return Ok(not(did, "policy not found")),
    }
    let Some(pass) = PASSES.may_load(deps.storage, (&me_id.did, policy_id))? else {
        return Ok(not(did, "no Pass for this ME ID"));
    };
    if pass.revoked {
        return Ok(not(did, "Pass is revoked"));
    }
    if env.block.time.seconds() >= pass.expires_at {
        return Ok(not(did, "Pass has expired"));
    }
    Ok(EligibilityResponse {
        eligible: true,
        did,
        expires_at: Some(pass.expires_at),
        reason: None,
    })
}
