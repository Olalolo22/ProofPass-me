//! Live ME ID lookups against ME Hub's `x/did` module.
//!
//! ME Hub whitelists one identity query for CosmWasm contracts:
//! `/metaearth.did.Query/Did`, which takes an address and returns that
//! address's `DidInfo` (see openmetaearth/me-hub `proto/metaearth/did`).

use cosmwasm_std::{
    to_json_vec, Binary, ContractResult, Deps, Empty, QueryRequest, SystemResult,
};
use prost::Message;
use serde::Deserialize;

pub const DID_QUERY_PATH: &str = "/metaearth.did.Query/Did";

/// `metaearth.did.QueryDid` request.
#[derive(Clone, PartialEq, Message)]
pub struct QueryDidRequest {
    #[prost(string, tag = "1")]
    pub address: String,
}

/// `metaearth.did.QueryDidResponse`.
#[derive(Clone, PartialEq, Message)]
pub struct QueryDidResponse {
    #[prost(message, optional, tag = "1")]
    pub info: Option<DidInfo>,
}

/// `metaearth.did.DidInfo`.
#[derive(Clone, PartialEq, Message)]
pub struct DidInfo {
    /// Same as the ME ID.
    #[prost(string, tag = "1")]
    pub did: String,
    #[prost(string, tag = "2")]
    pub address: String,
    #[prost(string, tag = "3")]
    pub pubkey: String,
    /// DidStatus: 0 = inactive, 1 = active.
    #[prost(int32, tag = "4")]
    pub status: i32,
    #[prost(string, tag = "5")]
    pub region_id: String,
    /// KycLevel: 0 (none) to 5.
    #[prost(int32, tag = "6")]
    pub kyc_level: i32,
    /// Linked account (e.g. a MetaMask address bound to this ME ID).
    #[prost(string, tag = "7")]
    pub sub_account: String,
}

pub const DID_STATUS_ACTIVE: i32 = 1;

/// The parts of an ME ID this contract cares about.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MeId {
    pub did: String,
    pub active: bool,
    pub kyc_level: u32,
}

/// Look up the ME ID behind `address`. Returns `Ok(None)` if the chain says
/// the address has no ME ID, and `Err` only if the query itself could not run.
pub fn query_me_id(deps: Deps, address: &str) -> Result<Option<MeId>, String> {
    let request: QueryRequest<Empty> = QueryRequest::Stargate {
        path: DID_QUERY_PATH.to_string(),
        data: Binary::from(
            QueryDidRequest {
                address: address.to_string(),
            }
            .encode_to_vec(),
        ),
    };
    let raw = to_json_vec(&request).map_err(|e| e.to_string())?;

    let bytes = match deps.querier.raw_query(&raw) {
        SystemResult::Ok(ContractResult::Ok(bytes)) => bytes,
        // The chain returns an error when the address has no ME ID.
        SystemResult::Ok(ContractResult::Err(_)) => return Ok(None),
        SystemResult::Err(e) => return Err(e.to_string()),
    };

    decode_did_response(bytes.as_slice())
}

/// ME Hub may hand the response back as protobuf (current wasmd behaviour) or
/// as JSON (older wasmd behaviour). Accept both, so we don't depend on which.
pub fn decode_did_response(bytes: &[u8]) -> Result<Option<MeId>, String> {
    if let Some(id) = decode_protobuf(bytes) {
        return Ok(id);
    }
    decode_json(bytes)
}

fn decode_protobuf(bytes: &[u8]) -> Option<Option<MeId>> {
    // JSON always starts with '{'; protobuf field 1 (message) starts with 0x0a.
    if bytes.first() == Some(&b'{') {
        return None;
    }
    let resp = QueryDidResponse::decode(bytes).ok()?;
    Some(resp.info.and_then(|info| {
        if info.did.is_empty() {
            None
        } else {
            Some(MeId {
                did: info.did,
                active: info.status == DID_STATUS_ACTIVE,
                kyc_level: info.kyc_level.max(0) as u32,
            })
        }
    }))
}

/// Enum fields arrive as names ("DID_STATUS_ACTIVE") or numbers in JSON.
#[derive(Deserialize)]
#[serde(untagged)]
enum EnumValue {
    Num(i64),
    Name(String),
}

#[derive(Deserialize)]
struct JsonDidInfo {
    #[serde(default)]
    did: String,
    #[serde(default)]
    status: Option<EnumValue>,
    #[serde(default, alias = "kyc_level", rename = "kycLevel")]
    kyc_level: Option<EnumValue>,
}

#[derive(Deserialize)]
struct JsonDidResponse {
    info: Option<JsonDidInfo>,
}

fn decode_json(bytes: &[u8]) -> Result<Option<MeId>, String> {
    let resp: JsonDidResponse =
        serde_json_wasm::from_slice(bytes).map_err(|e| format!("undecodable ME ID response: {e}"))?;
    let Some(info) = resp.info else {
        return Ok(None);
    };
    if info.did.is_empty() {
        return Ok(None);
    }
    let active = match info.status {
        Some(EnumValue::Num(n)) => n == DID_STATUS_ACTIVE as i64,
        Some(EnumValue::Name(s)) => s == "DID_STATUS_ACTIVE",
        None => false,
    };
    let kyc_level = match info.kyc_level {
        Some(EnumValue::Num(n)) => n.max(0) as u32,
        Some(EnumValue::Name(s)) => kyc_name_to_level(&s),
        None => 0,
    };
    Ok(Some(MeId {
        did: info.did,
        active,
        kyc_level,
    }))
}

fn kyc_name_to_level(name: &str) -> u32 {
    match name {
        "KYC_LEVEL_ONE" => 1,
        "KYC_LEVEL_TWO" => 2,
        "KYC_LEVEL_THREE" => 3,
        "KYC_LEVEL_FOUR" => 4,
        "KYC_LEVEL_FIVE" => 5,
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn decodes_protobuf_response() {
        let resp = QueryDidResponse {
            info: Some(DidInfo {
                did: "did:me:abc".into(),
                address: "me1xyz".into(),
                status: 1,
                kyc_level: 2,
                ..Default::default()
            }),
        };
        let id = decode_did_response(&resp.encode_to_vec()).unwrap().unwrap();
        assert_eq!(id.did, "did:me:abc");
        assert!(id.active);
        assert_eq!(id.kyc_level, 2);
    }

    #[test]
    fn decodes_json_response_with_enum_names() {
        let json = br#"{"info":{"did":"did:me:abc","status":"DID_STATUS_ACTIVE","kycLevel":"KYC_LEVEL_THREE"}}"#;
        let id = decode_did_response(json).unwrap().unwrap();
        assert!(id.active);
        assert_eq!(id.kyc_level, 3);
    }

    #[test]
    fn inactive_status_is_not_active() {
        let json = br#"{"info":{"did":"did:me:abc","status":0,"kycLevel":2}}"#;
        let id = decode_did_response(json).unwrap().unwrap();
        assert!(!id.active);
    }

    #[test]
    fn empty_did_means_no_me_id() {
        let resp = QueryDidResponse { info: None };
        assert_eq!(decode_did_response(&resp.encode_to_vec()).unwrap(), None);
    }
}
