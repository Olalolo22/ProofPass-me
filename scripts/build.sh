#!/usr/bin/env bash
# Build the ME contracts into deployable .wasm files in artifacts/.
#
# Same recipe other ME Hub contracts use: Rust 1.81 (ME Hub runs wasmvm 1.4,
# which rejects wasm features newer Rust turns on), stripped, shrunk with
# wasm-opt, checked for floating point, then validated with cosmwasm-check.
# Works in GitHub Codespaces and in CI. Needs rustup, Node (npx) and cargo.
set -euo pipefail
cd "$(dirname "$0")/.."

TOOLCHAIN=1.81.0
BINARYEN=binaryen@116.0.0
CONTRACTS=("pass_registry:pass-registry" "gated_vault:gated-vault")

rustup toolchain install "$TOOLCHAIN" --profile minimal --target wasm32-unknown-unknown >/dev/null
mkdir -p artifacts

for entry in "${CONTRACTS[@]}"; do
  lib="${entry%%:*}"; pkg="${entry##*:}"
  echo "==> building $pkg"
  RUSTFLAGS="-C link-arg=-s" cargo "+$TOOLCHAIN" build --release --lib --locked \
    --target wasm32-unknown-unknown -p "$pkg"
  npx -y -p "$BINARYEN" wasm-opt -Oz --signext-lowering \
    "target/wasm32-unknown-unknown/release/$lib.wasm" -o "artifacts/$lib.wasm"
  # CosmWasm forbids floating point.
  floats=$(npx -y -p "$BINARYEN" wasm-opt "artifacts/$lib.wasm" --print | grep -nE '\(f(32|64)\.' | head -5 || true)
  if [ -n "$floats" ]; then
    echo "error: floating-point instructions in artifacts/$lib.wasm:" >&2
    echo "$floats" >&2
    exit 1
  fi
  ls -l "artifacts/$lib.wasm"
done

(cd artifacts && sha256sum *.wasm > checksums.txt)

# cosmwasm-check 1.5 only links with an older Rust, so install it with the same 1.81 toolchain.
command -v cosmwasm-check >/dev/null || cargo "+$TOOLCHAIN" install cosmwasm-check --version "~1.5" --locked
# Capabilities ME Hub's wasmd offers (wasmd 0.43 AllCapabilities).
cosmwasm-check \
  --available-capabilities iterator,staking,stargate,cosmwasm_1_1,cosmwasm_1_2,cosmwasm_1_3,cosmwasm_1_4 \
  artifacts/*.wasm

echo "==> done: artifacts/"
cat artifacts/checksums.txt
