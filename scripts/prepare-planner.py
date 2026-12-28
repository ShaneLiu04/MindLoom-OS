"""Download the model that understands speech, or verify the installed file without network access."""
import argparse
import hashlib
import os
from pathlib import Path

REPO = "Qwen/Qwen3-4B-GGUF"
REVISION = "bc640142c66e1fdd12af0bd68f40445458f3869b"
FILE = "Qwen3-4B-Q5_K_M.gguf"
CHECKSUM = "aca596860e8cb40af6539e3f2ea40df305f42515deac56d49c08d39a02e6533f"
folder = Path(__file__).resolve().parents[1] / "agentic-os/build/planner"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--verify", action="store_true", help="only verify the local file")
if not parser.parse_args().verify:
    os.environ.setdefault("HF_HUB_DISABLE_XET", "1")
    from huggingface_hub import hf_hub_download
    hf_hub_download(repo_id=REPO, filename=FILE, revision=REVISION, local_dir=folder, token=False)
with (folder / FILE).open("rb") as stream:
    if hashlib.file_digest(stream, "sha256").hexdigest() != CHECKSUM:
        raise SystemExit("Wrong SHA-256: do not use this model")
print(f"Verified {REPO}@{REVISION[:10]} ({FILE}, Apache-2.0)")
