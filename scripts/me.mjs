#!/usr/bin/env node
// ProofPass on ME Network: deploy and use the contracts from the command line.
//
// Setup (once, from scripts/):  npm install
// Your wallet:                  export ME_MNEMONIC="word1 word2 ..."   (never commit it)
//
// Commands:
//   node me.mjs whoami                       your ME address and MEC balance
//   node me.mjs deploy [--vkey 0x..]         upload + set up registry and vault, save run-records/
//   node me.mjs set-vkey 0x..               point the registry at a rebuilt proving program (admin)
//   node me.mjs issue <me_proof.json>        send your proof, get a Pass on your ME ID
//   node me.mjs eligible <address> [policy]  "is this address eligible?" (default policy 1)
//   node me.mjs can-deposit <address>        would the vault accept this address?
//   node me.mjs deposit <umec>               deposit into the vault (needs a Pass)
//   node me.mjs withdraw <umec>              withdraw from the vault (always allowed)
//
// Network settings (defaults are ME testnet, as used by other HARBOR projects):
//   ME_CHAIN_ID  mechain_400-1
//   ME_RPC       https://beta-hub-26657.explorer-testnet.me
//   ME_GAS_PRICE 0.1umec
//   ME_MIN_KYC   2        (minimum ME ID KYC level for a Pass)

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { SigningCosmWasmClient, CosmWasmClient } from "@cosmjs/cosmwasm-stargate";
import { DirectSecp256k1HdWallet } from "@cosmjs/proto-signing";
import { GasPrice } from "@cosmjs/stargate";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NET = {
  chainId: process.env.ME_CHAIN_ID ?? "mechain_400-1",
  rpc: process.env.ME_RPC ?? "https://beta-hub-26657.explorer-testnet.me",
  gasPrice: process.env.ME_GAS_PRICE ?? "0.1umec",
  prefix: "me",
  denom: "umec",
  explorer: "https://www.explorer-testnet.me",
};
const RECORDS = join(ROOT, "run-records", `${NET.chainId}.json`);

// Policies and approved document signers (sha256 of the signer's certificate,
// as output by the proving program). Both come from the sample documents in
// proofpass-core; prove-me prints the issuer hash for any other document.
const POLICIES = [
  {
    id: 1,
    name: "Accredited investor",
    validity_secs: 365 * 24 * 3600,
    issuers: ["0x3da288f764431cb9c5898ccf3028f5f295bfb5f1ee7045a1f42c7cecdcf09600"], // DocuSign (DigiCert G4)
  },
  {
    id: 2,
    name: "Licensed pharmacist (testnet mock board)",
    validity_secs: 365 * 24 * 3600,
    issuers: ["0x2bb2c46d57721e78fa8d87d74e7ce47b0a828753de6c17ae00b4b9b81491b6cc"],
  },
];

// Program key of the ProofPass proving program (from a real proof made with
// the pinned build). Override with --vkey or ME_PROGRAM_VKEY if you rebuild it.
const DEFAULT_VKEY = "0x00ab001bab34c8d8f24efa0a05d6d633db29310ef8a6888cc24123ceb5c72a66";

const VAULT = { name: "Demo Treasury Fund (accredited investors only)", policy_id: 1 };

function die(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}

function records() {
  return existsSync(RECORDS) ? JSON.parse(readFileSync(RECORDS, "utf8")) : null;
}

function saveRecords(r) {
  mkdirSync(dirname(RECORDS), { recursive: true });
  writeFileSync(RECORDS, JSON.stringify(r, null, 2) + "\n");
}

function txLink(hash) {
  return `${NET.explorer}/tx/${hash}`;
}

async function signer() {
  const mnemonic = process.env.ME_MNEMONIC?.trim();
  if (!mnemonic) die("set ME_MNEMONIC to your wallet's recovery phrase (never commit it)");
  const wallet = await DirectSecp256k1HdWallet.fromMnemonic(mnemonic, { prefix: NET.prefix });
  const [{ address }] = await wallet.getAccounts();
  const client = await SigningCosmWasmClient.connectWithSigner(NET.rpc, wallet, {
    gasPrice: GasPrice.fromString(NET.gasPrice),
  });
  const chainId = await client.getChainId();
  if (chainId !== NET.chainId) die(`connected to ${chainId}, expected ${NET.chainId}`);
  return { client, address };
}

function contracts() {
  const r = records();
  if (!r) die(`no deployment found at ${RECORDS}; run "node me.mjs deploy" first`);
  return r;
}

const commands = {
  async whoami() {
    const { client, address } = await signer();
    const bal = await client.getBalance(address, NET.denom);
    console.log(`address: ${address}`);
    console.log(`balance: ${bal.amount} ${bal.denom}`);
  },

  async deploy(args) {
    const vkeyFlag = args.indexOf("--vkey");
    const vkey = vkeyFlag >= 0 ? args[vkeyFlag + 1] : process.env.ME_PROGRAM_VKEY ?? DEFAULT_VKEY;
    const minKyc = Number(process.env.ME_MIN_KYC ?? 2);
    const { client, address } = await signer();
    const log = [];
    const step = (what, res) => {
      log.push({ what, tx: res.transactionHash, link: txLink(res.transactionHash) });
      console.log(`  ✓ ${what}  ${txLink(res.transactionHash)}`);
    };

    console.log(`Deploying to ${NET.chainId} as ${address}`);
    const wasm = (name) => {
      const p = join(ROOT, "artifacts", `${name}.wasm`);
      if (!existsSync(p)) die(`${p} missing; run scripts/build.sh first`);
      return readFileSync(p);
    };

    const regUpload = await client.upload(address, wasm("pass_registry"), "auto");
    step(`upload pass_registry (code ${regUpload.codeId})`, regUpload);
    const vaultUpload = await client.upload(address, wasm("gated_vault"), "auto");
    step(`upload gated_vault (code ${vaultUpload.codeId})`, vaultUpload);

    const reg = await client.instantiate(
      address,
      regUpload.codeId,
      { admin: address, program_vkey_hash: vkey, min_kyc_level: minKyc },
      "ProofPass Pass registry",
      "auto",
      { admin: address },
    );
    step(`instantiate registry ${reg.contractAddress}`, reg);

    for (const p of POLICIES) {
      step(
        `policy ${p.id} on (${p.name})`,
        await client.execute(
          address,
          reg.contractAddress,
          { set_policy: { policy_id: p.id, active: true, validity_secs: p.validity_secs } },
          "auto",
        ),
      );
      for (const issuer_hash of p.issuers) {
        step(
          `approve issuer for policy ${p.id}`,
          await client.execute(
            address,
            reg.contractAddress,
            { set_approved_issuer: { policy_id: p.id, issuer_hash, approved: true } },
            "auto",
          ),
        );
      }
    }

    const vault = await client.instantiate(
      address,
      vaultUpload.codeId,
      { name: VAULT.name, registry: reg.contractAddress, policy_id: VAULT.policy_id, denom: NET.denom },
      "ProofPass demo gated vault",
      "auto",
      { admin: address },
    );
    step(`instantiate vault ${vault.contractAddress}`, vault);

    saveRecords({
      chain_id: NET.chainId,
      deployed_at: new Date().toISOString(),
      deployer: address,
      program_vkey_hash: vkey,
      min_kyc_level: minKyc,
      registry: { code_id: regUpload.codeId, address: reg.contractAddress },
      vault: { code_id: vaultUpload.codeId, address: vault.contractAddress, ...VAULT },
      policies: POLICIES,
      transactions: log,
    });
    console.log(`\nSaved ${RECORDS}`);
  },

  async issue([file]) {
    if (!file) die("usage: node me.mjs issue <me_proof.json>");
    const proof = JSON.parse(readFileSync(file, "utf8"));
    const { client, address } = await signer();
    if (proof.me_address && proof.me_address !== address) {
      die(`this proof is for ${proof.me_address}, but your wallet is ${address}`);
    }
    const { registry } = contracts();
    const res = await client.execute(address, registry.address, proof.issue_pass_msg, "auto");
    const attr = (k) =>
      res.events.flatMap((e) => e.attributes).find((a) => a.key === k)?.value;
    console.log(`Pass issued to ME ID ${attr("did")}, policy ${attr("policy_id")}, expires ${attr("expires_at")}`);
    console.log(txLink(res.transactionHash));
  },

  async "set-vkey"([vkey]) {
    if (!/^0x[0-9a-fA-F]{64}$/.test(vkey ?? "")) die("usage: node me.mjs set-vkey 0x<64 hex>");
    const { client, address } = await signer();
    const { registry } = contracts();
    const res = await client.execute(address, registry.address, { update_program_vkey: { program_vkey_hash: vkey } }, "auto");
    const r = records();
    if (r) {
      r.program_vkey_hash = vkey;
      r.transactions = [...(r.transactions ?? []), { what: `update program vkey to ${vkey}`, tx: res.transactionHash, link: txLink(res.transactionHash) }];
      writeFileSync(RECORDS, JSON.stringify(r, null, 2) + "\n");
    }
    console.log(`Registry now accepts proofs from program ${vkey}: ${txLink(res.transactionHash)}`);
  },

  async eligible([addr, policy = "1"]) {
    if (!addr) die("usage: node me.mjs eligible <address> [policy]");
    const client = await CosmWasmClient.connect(NET.rpc);
    const { registry } = contracts();
    console.log(
      await client.queryContractSmart(registry.address, {
        is_eligible: { address: addr, policy_id: Number(policy) },
      }),
    );
  },

  async "can-deposit"([addr]) {
    if (!addr) die("usage: node me.mjs can-deposit <address>");
    const client = await CosmWasmClient.connect(NET.rpc);
    const { vault } = contracts();
    console.log(await client.queryContractSmart(vault.address, { can_deposit: { address: addr } }));
  },

  async deposit([amount]) {
    if (!amount) die("usage: node me.mjs deposit <umec>");
    const { client, address } = await signer();
    const { vault } = contracts();
    const res = await client.execute(address, vault.address, { deposit: {} }, "auto", undefined, [
      { denom: NET.denom, amount: String(amount) },
    ]);
    console.log(`Deposited ${amount} ${NET.denom}: ${txLink(res.transactionHash)}`);
  },

  async withdraw([amount]) {
    if (!amount) die("usage: node me.mjs withdraw <umec>");
    const { client, address } = await signer();
    const { vault } = contracts();
    const res = await client.execute(address, vault.address, { withdraw: { amount: String(amount) } }, "auto");
    console.log(`Withdrew ${amount} ${NET.denom}: ${txLink(res.transactionHash)}`);
  },
};

const [cmd, ...rest] = process.argv.slice(2);
if (!commands[cmd]) {
  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").slice(1, 21).join("\n"));
  process.exit(cmd ? 1 : 0);
}
commands[cmd](rest).catch((e) => die(e.message ?? String(e)));
