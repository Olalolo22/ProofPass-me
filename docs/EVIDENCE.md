# Evidence

Every claim below points to something you can open. Only things that have actually happened are listed. All of it is on ME testnet (`mechain_400-1`).

## On the chain

| Claim | Where to check |
|---|---|
| Pass registry is deployed | `me13hghx9yws08vu02vxum2g5mq9xlrs4ywc5jawcrp0tejpqcepm8shk56x0` (code 217) |
| Demo fund is deployed | `me10pa0ap84rzkajdd3e3fw0rc5khenhllkvc6kzxd9c3tjzytn0hgs8fu9rd` (code 218) |
| Every deploy and setup step | [run-records/mechain_400-1.json](../run-records/mechain_400-1.json), each with an explorer link |
| A real Pass was issued from the demo site, using a wallet, on 21 Dec 2026 | [transaction](https://www.explorer-testnet.me/tx/78BB0CEAF46AA68BE9EE55684D49CFCE8277FE9ECC38C8ED62546CE92556F9C7) (Licensed pharmacist, policy 2, tied to a verified ME ID) |
| An Accredited investor Pass was issued the same way, which is what unlocks the demo fund | [transaction](https://www.explorer-testnet.me/tx/EDEC213B9B133FF1A927C9D70E92FACBAEA5DBA7442109F9171ED1A28C29E22A) (policy 1, tied to the same ME ID) |
| Registry only accepts ME IDs at advanced verification | Registry setting: minimum level 2 |

## Video

| Claim | Where to check |
|---|---|
| The full flow, recorded | https://youtu.be/e3Ll41GGsuY |

## Proofs

| Claim | Where to check |
|---|---|
| Proofs are made locally from a signed PDF | `prover/` and `prover/modal_prove.py` |
| The proofs match the program the registry trusts | Program key `0x00ab001b...2a66`, checked by `prover/modal_prove.py` and recorded in the run record |
| How long proving takes | Table in the [README](../README.md): about 9 to 13 minutes on a 32-core cloud machine, no GPU |

## For app builders

| Claim | Where to check |
|---|---|
| One call tells an app if an ME ID qualifies | [sdk/](../sdk/) and [docs/INTEGRATION.md](INTEGRATION.md) |
| The SDK works as described | `cd sdk && npm test` (9 offline tests) |
| The live call works against the chain | "For apps" panel on the demo site |

## Not built yet (stated on purpose)

- Proving on a phone. Proving runs on the user's own computer today.
- Private cloud proving (TEE). Roadmap only.
- ME Pass Mini App. Developer application sent 20 Dec 2026, pending review.
- Mainnet. Everything here is testnet.
