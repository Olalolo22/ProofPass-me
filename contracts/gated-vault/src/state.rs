use cosmwasm_schema::cw_serde;
use cosmwasm_std::{Addr, Uint128};
use cw_storage_plus::{Item, Map};

#[cw_serde]
pub struct Config {
    pub name: String,
    pub registry: Addr,
    pub policy_id: u32,
    pub denom: String,
}

pub const CONFIG: Item<Config> = Item::new("config");
pub const TOTAL: Item<Uint128> = Item::new("total");
pub const BALANCES: Map<&Addr, Uint128> = Map::new("balances");
