// ProofPass on ME: demo app. Plain ES module, no framework, no CDN.
// Read-only queries need no wallet; signing goes through Keplr or Leap.
import { CosmWasmClient, SigningCosmWasmClient, GasPrice } from "./vendor/cosmjs.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// ---------- config ----------
// Defaults are ME Hub testnet. deployment.json (copied from run-records/ when the site is
// published) fills in the contract addresses; ?registry=me1…&vault=me1… overrides them.
const CFG = {
  chainId: "mechain_400-1",
  chainName: "ME Hub testnet",
  rpc: "https://beta-hub-26657.explorer-testnet.me",
  rest: "https://beta-hub-1317.explorer-testnet.me",
  explorer: "https://www.explorer-testnet.me",
  gasPrice: "0.1umec",
  denom: "umec",
  decimals: 8,
  registry: "",
  vault: "",
  vaultName: "Demo Treasury Fund (accredited investors only)",
  vaultPolicy: 1,
  policies: [
    { id: 1, name: "Accredited investor" },
    { id: 2, name: "Licensed pharmacist (testnet mock board)" },
  ],
};

async function loadConfig() {
  try {
    const r = await fetch("./deployment.json", { cache: "no-store" });
    if (r.ok) {
      const d = await r.json();
      if (d.chain_id) CFG.chainId = d.chain_id;
      if (d.registry?.address) CFG.registry = d.registry.address;
      if (d.vault?.address) CFG.vault = d.vault.address;
      if (d.vault?.name) CFG.vaultName = d.vault.name;
      if (d.vault?.policy_id) CFG.vaultPolicy = d.vault.policy_id;
      if (Array.isArray(d.policies) && d.policies.length) CFG.policies = d.policies.map((p) => ({ id: p.id, name: p.name }));
    }
  } catch { /* no deployment file: use defaults and URL params */ }
  const u = new URLSearchParams(location.search);
  for (const k of ["registry", "vault", "rpc", "rest", "chainId"]) if (u.get(k)) CFG[k] = u.get(k);
}

// ---------- state ----------
let reader = null;   // read-only client
let signer = null;   // signing client, null in view-only mode
let me = "";         // current address
let policy = 1;      // policy shown in step 2
let proofFile = null;

const isAddr = (a) => /^me1[02-9ac-hj-np-z]{38,58}$/.test(a);
const policyName = (id) => CFG.policies.find((p) => p.id === id)?.name ?? `Policy ${id}`;
const txLink = (h) => `<a href="${CFG.explorer}/tx/${esc(h)}" target="_blank" rel="noopener">view transaction</a>`;
const addrLink = (a) => `<span class="mono">${esc(a)}</span>`;
const fmtDate = (secs) => new Date(Number(secs) * 1000).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });

// MEC <-> umec without floating point
function toBase(mec) {
  const s = String(mec).trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const [w, f = ""] = s.split(".");
  if (f.length > CFG.decimals) return null;
  const v = BigInt(w) * 10n ** BigInt(CFG.decimals) + BigInt((f + "0".repeat(CFG.decimals)).slice(0, CFG.decimals));
  return v > 0n ? v.toString() : null;
}
function fromBase(umec) {
  const v = BigInt(umec ?? 0);
  const d = 10n ** BigInt(CFG.decimals);
  const f = (v % d).toString().padStart(CFG.decimals, "0").replace(/0+$/, "");
  return `${v / d}${f ? "." + f : ""} MEC`;
}

// Chain errors are long; keep the contract's own sentence.
function cleanError(e) {
  let m = String(e?.message ?? e);
  const hit = m.match(/execute wasm contract failed[^:]*:\s*(.*)$/s) || m.match(/message index: \d+:\s*(.*)$/s);
  if (hit) m = hit[1];
  m = m.replace(/: execute wasm contract failed.*$/s, "").replace(/\[CosmWasm.*$/s, "").trim();
  if (/Request rejected|rejected by user/i.test(m)) return "You cancelled in the wallet.";
  if (/insufficient funds/i.test(m)) return "Not enough MEC in this wallet for that (plus the fee).";
  if (/does not exist on chain/i.test(m)) return "This wallet has never been used on ME Hub. Get some testnet MEC first.";
  return m;
}
function say(id, text, kind = "") {
  const el = $(id);
  el.className = `msg ${kind}`;
  el.innerHTML = text;
}

const q = (contract, msg) => reader.queryContractSmart(contract, msg);

// ---------- connect ----------
const chainInfo = () => ({
  chainId: CFG.chainId,
  chainName: CFG.chainName,
  rpc: CFG.rpc,
  rest: CFG.rest,
  bip44: { coinType: 118 },
  bech32Config: {
    bech32PrefixAccAddr: "me", bech32PrefixAccPub: "mepub",
    bech32PrefixValAddr: "mevaloper", bech32PrefixValPub: "mevaloperpub",
    bech32PrefixConsAddr: "mevalcons", bech32PrefixConsPub: "mevalconspub",
  },
  currencies: [{ coinDenom: "MEC", coinMinimalDenom: CFG.denom, coinDecimals: CFG.decimals }],
  feeCurrencies: [{ coinDenom: "MEC", coinMinimalDenom: CFG.denom, coinDecimals: CFG.decimals, gasPriceStep: { low: 0.1, average: 0.1, high: 0.2 } }],
  stakeCurrency: { coinDenom: "MEC", coinMinimalDenom: CFG.denom, coinDecimals: CFG.decimals },
  features: ["cosmwasm"],
});

async function connectWallet(name) {
  const w = name === "leap" ? window.leap : window.keplr;
  if (!w) {
    say("connect-msg", name === "leap"
      ? `No Leap found. Install it from <a href="https://www.leapwallet.io/">leapwallet.io</a>, or open this page in Leap's in-app browser.`
      : `No Keplr found. Install it from <a href="https://www.keplr.app/">keplr.app</a>, or open this page in Keplr's in-app browser.`, "err");
    return;
  }
  try {
    say("connect-msg", "Waiting for your wallet…");
    await w.experimentalSuggestChain(chainInfo());
    await w.enable(CFG.chainId);
    const offline = w.getOfflineSignerAuto ? await w.getOfflineSignerAuto(CFG.chainId) : w.getOfflineSigner(CFG.chainId);
    const [acct] = await offline.getAccounts();
    signer = await SigningCosmWasmClient.connectWithSigner(CFG.rpc, offline, { gasPrice: GasPrice.fromString(CFG.gasPrice) });
    await show(acct.address, false);
  } catch (e) {
    say("connect-msg", esc(cleanError(e)), "err");
  }
}

async function show(addr, readOnly) {
  me = addr;
  if (readOnly) signer = null;
  $("connect").hidden = true;
  $("app").hidden = false;
  $("addr").textContent = me;
  $("ro").hidden = !readOnly;
  document.body.dataset.readonly = readOnly ? "1" : "";
  if (!readOnly) for (const id of ["amount", "proof-file"]) $(id).disabled = false;
  if (location.hash !== `#${me}`) history.replaceState(null, "", `${location.pathname}${location.search}#${me}`);
  await refresh();
}

// ---------- render ----------
async function refresh() {
  if (!CFG.registry) {
    $("meid").innerHTML = `<p class="note">The contracts aren't set yet. Deploy them, then open this page with <span class="mono">?registry=me1…&amp;vault=me1…</span>.</p>`;
    return;
  }
  await Promise.all([renderIdentity(), renderVault()]);
  renderDev();
  lockdown();
}

let lastElig = null;
async function renderIdentity() {
  let e;
  try {
    e = await q(CFG.registry, { is_eligible: { address: me, policy_id: policy } });
  } catch (err) {
    $("meid").innerHTML = `<p class="msg err">Couldn't reach ME Hub: ${esc(cleanError(err))}</p>`;
    return;
  }
  lastElig = e;
  const r = e.reason ?? "";
  const meidProblem = /no ME ID|not active|KYC level|could not read ME ID/.test(r);

  // Step 1: the ME ID
  if (e.did && !meidProblem) {
    $("s-meid").classList.add("done");
    $("meid").innerHTML = `<span class="status ok">Verified ME ID</span><dl class="kv"><dt>ME ID</dt><dd class="mono">${esc(e.did)}</dd></dl>`;
  } else {
    $("s-meid").classList.remove("done");
    const help = /no ME ID/.test(r)
      ? "This address has no ME ID yet. Create one in the ME Pass app and finish verification, then come back."
      : /KYC level/.test(r) ? "This ME ID needs a higher verification level. Finish advanced verification in the ME Pass app."
      : /not active/.test(r) ? "This ME ID isn't active right now." : r;
    $("meid").innerHTML = `<span class="status bad">Not ready</span><p class="muted" style="margin-top:8px">${esc(help)}</p>`;
  }

  // Step 2: the Pass
  renderTabs();
  $("get-pass").hidden = true;
  if (!e.did || meidProblem) {
    $("s-pass").classList.remove("done");
    $("pass").innerHTML = `<p class="muted">Your Pass is linked to your ME ID, so that comes first.</p>`;
    return;
  }
  let p = null;
  try { p = await q(CFG.registry, { pass: { did: e.did, policy_id: policy } }); } catch { /* treat as none */ }
  if (p) {
    const now = Date.now() / 1000;
    const state = p.revoked ? "revoked" : now >= Number(p.expires_at) ? "expired" : "active";
    const badge = { active: ["ok", "Valid"], revoked: ["bad", "Revoked"], expired: ["warn", "Expired"] }[state];
    $("s-pass").classList.toggle("done", state === "active");
    $("pass").innerHTML = `
      <div class="pass-card ${state}">
        <div class="seal" aria-hidden="true">✓</div>
        <div class="kind">ProofPass · Policy ${esc(p.policy_id)}</div>
        <div class="title">${esc(policyName(p.policy_id))}</div>
        <div class="label">Bound to ME ID</div>
        <div class="meid">${esc(p.did)}</div>
        <div class="foot"><span class="status ${badge[0]}">${badge[1]}</span><span>Issued ${fmtDate(p.issued_at)} · Expires ${fmtDate(p.expires_at)}</span></div>
      </div>
      <p class="muted">This Pass can't be moved to another wallet. It holds no part of your document, only the fact that it checked out.</p>`;
    if (state === "expired") showGetPass();
  } else {
    $("s-pass").classList.remove("done");
    $("pass").innerHTML = `<p class="muted">No ${esc(policyName(policy))} Pass yet.</p>`;
    showGetPass();
  }
}

function renderTabs() {
  $("policy-tabs").innerHTML = CFG.policies
    .map((p) => `<button role="tab" data-p="${p.id}" aria-selected="${p.id === policy}">${esc(p.name)}</button>`)
    .join("");
  $("policy-tabs").querySelectorAll("button").forEach((b) => {
    b.onclick = () => { policy = Number(b.dataset.p); renderIdentity().then(renderDev).then(lockdown); };
  });
}

function showGetPass() {
  $("get-pass").hidden = false;
  $("cmd").textContent = `cd prover\ncargo run --release --features native-gnark -- \\\n  --pdf your-signed-letter.pdf \\\n  --policy-id ${policy} \\\n  --me-address ${me} \\\n  --out me_proof.json`;
  $("issue").disabled = !signer || !proofFile;
}

async function renderVault() {
  if (!CFG.vault) {
    $("vault-name").textContent = "Demo fund";
    $("gate").innerHTML = `<p class="note">No vault set.</p>`;
    return;
  }
  try {
    const [cfg, bal, can] = await Promise.all([
      q(CFG.vault, { config: {} }),
      q(CFG.vault, { balance: { address: me } }),
      q(CFG.vault, { can_deposit: { address: me } }),
    ]);
    $("vault-name").textContent = cfg.name;
    $("vault-sub").textContent = `Only holders of a valid ${policyName(cfg.policy_id)} Pass can deposit. Anyone can always withdraw what they put in.`;
    $("bal").textContent = fromBase(bal.balance);
    $("total").textContent = fromBase(cfg.total_deposits);
    $("s-vault").classList.toggle("done", can.allowed);
    $("gate").innerHTML = can.allowed
      ? `<span class="status ok">You're eligible to deposit</span>`
      : `<span class="status bad">Deposits locked</span><span class="muted"> · ${esc(can.reason ?? "no valid Pass")}</span>`;
    $("deposit").disabled = !signer || !can.allowed;
    $("withdraw").disabled = !signer || BigInt(bal.balance) === 0n;
  } catch (err) {
    $("gate").innerHTML = `<p class="msg err">Couldn't read the fund: ${esc(cleanError(err))}</p>`;
  }
}

async function renderDev() {
  const call = { is_eligible: { address: me, policy_id: policy } };
  $("dev-call").textContent = `registry ${CFG.registry}\nquery   ${JSON.stringify(call)}`;
  $("dev-out").textContent = lastElig ? JSON.stringify(lastElig, null, 2) : "";
}

function lockdown() {
  if (signer) return;
  for (const id of ["issue", "deposit", "withdraw", "amount", "proof-file"]) $(id).disabled = true;
}

function renderFooter() {
  const rows = [];
  if (CFG.registry) rows.push(`Pass registry: ${addrLink(CFG.registry)}`);
  if (CFG.vault) rows.push(`Demo fund: ${addrLink(CFG.vault)}`);
  $("contracts").innerHTML = rows.map((r) => `<p>${r}</p>`).join("");
  $("net").textContent = CFG.chainName;
}

// ---------- actions ----------
const b64ToBytes = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
const hex = (u8) => [...u8].map((x) => x.toString(16).padStart(2, "0")).join("");

// Checks the proof file locally before asking the wallet to sign anything.
async function checkProof(json) {
  const msg = json?.issue_pass_msg?.issue_pass;
  if (!msg?.proof || !msg?.public_values) throw new Error("This isn't a me_proof.json from the ProofPass prover.");
  if (json.me_address && json.me_address !== me) throw new Error(`This proof was made for ${json.me_address}, not this wallet. Make it again with your address.`);
  const pv = b64ToBytes(msg.public_values);
  if (pv.length !== 108) throw new Error("The proof's public values have the wrong length.");
  const want = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(me)));
  if (hex(pv.slice(0, 32)) !== hex(want)) throw new Error("This proof is bound to a different wallet.");
  const pid = new DataView(pv.buffer, pv.byteOffset + 32, 4).getUint32(0, true);
  const signed = Number(new DataView(pv.buffer, pv.byteOffset + 100, 8).getBigUint64(0, true));
  return { pid, signed };
}

$("proof-file").onchange = async (ev) => {
  proofFile = null;
  $("issue").disabled = true;
  const f = ev.target.files?.[0];
  if (!f) return;
  $("proof-name").textContent = f.name;
  try {
    const json = JSON.parse(await f.text());
    const { pid, signed } = await checkProof(json);
    if (pid !== policy) {
      policy = pid;
      await renderIdentity();
      renderDev();
    }
    proofFile = json;
    $("issue").disabled = !signer;
    say("issue-msg", `Proof looks right: ${esc(policyName(pid))}, document signed ${fmtDate(signed)}. Ready to send.`, "ok");
  } catch (e) {
    say("issue-msg", esc(e.message), "err");
  }
};

$("issue").onclick = async () => {
  if (!signer || !proofFile) return;
  $("issue").disabled = true;
  say("issue-msg", "Sending the proof to ME Hub. Your wallet will ask you to approve…");
  try {
    const res = await signer.execute(me, CFG.registry, proofFile.issue_pass_msg, 1.5, "ProofPass: issue Pass");
    say("issue-msg", `Pass issued. ${txLink(res.transactionHash)}`, "ok");
    proofFile = null;
    $("proof-name").textContent = "Choose me_proof.json";
    $("proof-file").value = "";
    await refresh();
  } catch (e) {
    say("issue-msg", esc(cleanError(e)), "err");
    $("issue").disabled = false;
  }
};

async function vaultTx(kind) {
  const amount = toBase($("amount").value);
  if (!amount) { say("vault-msg", "Enter an amount in MEC, like 1 or 0.5.", "err"); return; }
  const btn = $(kind);
  btn.disabled = true;
  say("vault-msg", "Waiting for your wallet…");
  try {
    const res = kind === "deposit"
      ? await signer.execute(me, CFG.vault, { deposit: {} }, 1.5, "ProofPass demo: deposit", [{ denom: CFG.denom, amount }])
      : await signer.execute(me, CFG.vault, { withdraw: { amount } }, 1.5, "ProofPass demo: withdraw");
    say("vault-msg", `${kind === "deposit" ? "Deposited" : "Withdrew"} ${fromBase(amount)}. ${txLink(res.transactionHash)}`, "ok");
    $("amount").value = "";
    await renderVault();
  } catch (e) {
    say("vault-msg", esc(cleanError(e)), "err");
    btn.disabled = false;
  }
}
$("deposit").onclick = () => vaultTx("deposit");
$("withdraw").onclick = () => vaultTx("withdraw");

$("keplr").onclick = () => connectWallet("keplr");
$("leap").onclick = () => connectWallet("leap");
$("viewf").onsubmit = (ev) => {
  ev.preventDefault();
  const a = $("view-addr").value.trim();
  if (!isAddr(a)) { say("connect-msg", "That isn't an ME Hub address (they start with me1).", "err"); return; }
  show(a, true);
};
$("disconnect").onclick = () => {
  signer = null; me = ""; proofFile = null; lastElig = null;
  history.replaceState(null, "", location.pathname + location.search);
  $("app").hidden = true;
  $("connect").hidden = false;
  say("connect-msg", "");
};

// ---------- start ----------
await loadConfig();
policy = CFG.vaultPolicy;
renderFooter();
try {
  reader = await CosmWasmClient.connect(CFG.rpc);
} catch (e) {
  say("connect-msg", `Couldn't reach ME Hub (${esc(CFG.rpc)}). Try again in a moment.`, "err");
}
const fromHash = location.hash.slice(1);
if (isAddr(fromHash) && reader) show(fromHash, true);
