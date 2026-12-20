"""Make a ProofPass proof on a rented Modal machine.

For when your own computer doesn't have the ~64 GB of RAM a full proof needs.
Use it only with sample or test documents: the PDF is uploaded to Modal.

From the repo root, once:
    pip install modal
    python3 -m modal setup            # logs in through your browser

Then:
    modal run prover/modal_prove.py --address me1...your-address
    modal run prover/modal_prove.py --address me1... --dry   # quick check, no proof

Defaults: the sample attestation.pdf from the repo, policy 1 (accredited investor).
Other samples: --sample pharmacist | pharmacist-video | pharmacist-stage (policy 2)
Your own file: --pdf path/to/file.pdf --policy 1   Output name: --out me_proof.json
The proof is written to me_proof.json on your machine.

The first run also builds the prover (about 10-20 minutes); later runs reuse it.
"""

import json
import pathlib

import modal

REPO = "https://github.com/Olalolo22/ProofPass-me.git"
DEPLOYED_VKEY = "0x00ab001bab34c8d8f24efa0a05d6d633db29310ef8a6888cc24123ceb5c72a66"

ELF_DIR = "proofpass-core/sp1-zk-accredited-investor/target/elf-compilation/riscv64im-succinct-zkvm-elf/release"
ELF = f"{ELF_DIR}/zk-accredited-investor-program"
SAMPLE_PDF = "proofpass-core/attestation.pdf"
_MOCK = "proofpass-core/sp1-zk-accredited-investor/script"
# Sample documents in the repo: name -> (path in the repo, policy)
SAMPLES = {
    "investor": (SAMPLE_PDF, 1),
    "pharmacist": (f"{_MOCK}/pharmacist_license_mock.pdf", 2),
    "pharmacist-video": (f"{_MOCK}/fixtures/pharmacist_license_mock_video.pdf", 2),
    "pharmacist-stage": (f"{_MOCK}/fixtures/pharmacist_license_mock_stage.pdf", 2),
}

image = (
    modal.Image.debian_slim(python_version="3.11")
    .apt_install(
        "git", "curl", "ca-certificates", "build-essential", "pkg-config",
        "libssl-dev", "protobuf-compiler", "clang", "cmake",
    )
    .env({
        "PATH": "/root/.sp1/bin:/root/.cargo/bin:/usr/local/go/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin",
    })
    .run_commands(
        # Rust
        "curl -sSf https://sh.rustup.rs | sh -s -- -y --profile minimal",
        # Go, needed to build the Groth16 wrapper natively (no Docker)
        "curl -sSL https://go.dev/dl/go1.22.10.linux-amd64.tar.gz | tar -C /usr/local -xz",
        # SP1 toolchain, pinned to the version the proofs and registry use
        "curl -sSL https://sp1up.succinct.xyz | bash",
        "/root/.sp1/bin/sp1up --version v6.3.1",
    )
)

cache = modal.Volume.from_name("proofpass-prover-cache", create_if_missing=True)
app = modal.App("proofpass-prover", image=image)


def sh(cmd: str, cwd: str | None = None, env: dict | None = None) -> None:
    import os
    import subprocess

    print(f"\n$ {cmd}", flush=True)
    full_env = {**os.environ, **(env or {})}
    subprocess.run(cmd, shell=True, check=True, cwd=cwd, env=full_env)


@app.function(cpu=32, memory=98304, timeout=3 * 60 * 60, volumes={"/cache": cache})
def prove(pdf: bytes | None, policy: int, address: str, dry: bool, sample: str = "investor") -> dict:
    import os

    src = "/cache/src"
    if not os.path.isdir(f"{src}/.git"):
        sh(f"git clone --recurse-submodules {REPO} {src}")
    else:
        sh("git pull --ff-only && git submodule update --init --recursive", cwd=src)

    # 1. The proving program (built once, kept in the cache volume)
    if not os.path.exists(f"{src}/{ELF}"):
        sh("cargo prove build", cwd=f"{src}/proofpass-core/sp1-zk-accredited-investor/program")
        cache.commit()

    # 2. The prover itself (target dir in the volume, so rebuilds are quick)
    target = "/cache/prover-target"
    sh(
        "cargo build --release --features native-gnark --bin prove-me",
        cwd=f"{src}/prover",
        env={"CARGO_TARGET_DIR": target},
    )
    cache.commit()

    # 3. Prove
    # No PDF sent: use the sample from the repo copy on this machine
    if pdf is None:
        pdf = pathlib.Path(f"{src}/{SAMPLES[sample][0]}").read_bytes()
    pathlib.Path("/tmp/input.pdf").write_bytes(pdf)
    cmd = (
        f"{target}/release/prove-me --pdf /tmp/input.pdf --policy-id {policy} "
        f"--me-address {address} --elf {src}/{ELF} --out /tmp/me_proof.json"
    )
    if dry:
        cmd += " --execute-only"
    sh(cmd, cwd=f"{src}/prover", env={"SP1_PROVER": "cpu"})

    if dry:
        return {}
    return json.loads(pathlib.Path("/tmp/me_proof.json").read_text())


@app.local_entrypoint()
def main(
    address: str,
    pdf: str = "",
    sample: str = "investor",
    policy: int = 0,
    out: str = "me_proof.json",
    dry: bool = False,
):
    if not address.startswith("me1"):
        raise SystemExit("--address must be your ME Hub address (starts with me1)")
    if pdf:
        policy = policy or 1
        data = pathlib.Path(pdf).read_bytes()
        print(f"Sending {pdf} ({len(data)} bytes) for policy {policy}, address {address}")
    else:
        if sample not in SAMPLES:
            raise SystemExit(f"--sample must be one of: {', '.join(SAMPLES)}")
        policy = policy or SAMPLES[sample][1]
        data = None
        print(f"Using the sample {SAMPLES[sample][0]} for policy {policy}, address {address}")
    result = prove.remote(data, policy, address, dry, sample)
    if dry:
        print("\nDry run finished. Run again without --dry to make the proof.")
        return

    pathlib.Path(out).write_text(json.dumps(result, indent=2))
    print(f"\nProof written to {out}")
    vkey = result.get("program_vkey_hash", "")
    if vkey == DEPLOYED_VKEY:
        print("Program key matches the deployed registry. You can issue the Pass now.")
    else:
        print(
            "\nNOTE: this program key differs from the deployed registry:\n"
            f"  proof:    {vkey}\n  registry: {DEPLOYED_VKEY}\n"
            "Update the registry before issuing:\n"
            f"  cd scripts && node me.mjs set-vkey {vkey}"
        )
