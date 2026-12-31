"""Prepare the models that read papers and describe pictures, and the engine that runs them. --verify works offline.

python scripts/prepare-reader.py            the reader (9.1 GB) and the engine
python scripts/prepare-reader.py --eyes     also the picture model (1.7 GB)
"""
import argparse
import hashlib
import platform
import shutil
import urllib.request
import zipfile
from pathlib import Path

BUILD = Path(__file__).resolve().parents[1] / "agentic-os/build"
SCOPE = "https://modelscope.cn/models/OpenBMB/{repo}/resolve/master/{name}"
HUB = "https://huggingface.co/openbmb/{repo}/resolve/main/{name}"
READER = [("reader", "MiniCPM5-15B-A2.5B-GGUF", "MiniCPM5-15B-A2.5B-Q4_K_M.gguf", "658e7b698a9ad0a7bd061b9a676a48c5c6acc0cf8bb98e327d6b3c8b306cf523")]
EYES = [("eyes", "MiniCPM-V-4.7-1B-gguf", "MiniCPM-V-4_7-1B-Q4_K_M.gguf", "f18f594747e5317ab490cff9c06339c9cfb89acbe2f02ebc48a4e167bc23576d"),
        ("eyes", "MiniCPM-V-4.7-1B-gguf", "mmproj-model-f16.gguf", "fb9cc047a3cdad5317fd8433a4aeda2d22f00f02ca4bd93b34ad84165b25a900")]
ENGINE = ("https://github.com/ggml-org/llama.cpp/releases/download/b13863/llama-b13863-bin-win-cpu-x64.zip",
          "bc2450096f2ea7d178f7479a00edc008176bb3a6db47b46e03404c02e36a0f78")


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def fetch(urls, path, checksum):
    """Resumes a partial file. Any source will do, because the content hash is fixed."""
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists() and digest(path) == checksum:
        return
    part = path.with_suffix(path.suffix + ".part")
    for url in urls:
        try:
            have = part.stat().st_size if part.exists() else 0
            request = urllib.request.Request(url, headers={"User-Agent": "MindLoom", **({"Range": f"bytes={have}-"} if have else {})})
            with urllib.request.urlopen(request, timeout=60) as source, part.open("ab" if have and source.status == 206 else "wb") as out:
                print(f"Downloading {path.name} from {url.split('/')[2]}", flush=True)
                shutil.copyfileobj(source, out, 8 << 20)
        except OSError as error:
            print(f"  {error}; trying the next source", flush=True)
            continue
        if digest(part) == checksum:
            part.replace(path)
            return
        part.unlink()
    raise SystemExit(f"Could not download {path.name}. Run this again to resume.")


parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
parser.add_argument("--eyes", action="store_true", help="also prepare the picture model")
parser.add_argument("--verify", action="store_true", help="only verify local files")
args = parser.parse_args()
windows = platform.system() == "Windows" and platform.machine() == "AMD64"
server = BUILD / "engine" / ("llama-server.exe" if platform.system() == "Windows" else "llama-server")
if not args.verify and not server.exists():
    if windows:
        archive = BUILD / "engine/engine.zip"
        fetch([ENGINE[0]], archive, ENGINE[1])
        with zipfile.ZipFile(archive) as box:
            box.extractall(archive.parent)
        archive.unlink()
    else:
        print(f"Build llama.cpp b12847 or newer and place llama-server at {server}")
for folder, repo, name, checksum in READER + (EYES if args.eyes else []):
    path = BUILD / folder / name
    if not args.verify:
        fetch([SCOPE.format(repo=repo, name=name), HUB.format(repo=repo, name=name)], path, checksum)
    if not path.exists() or digest(path) != checksum:
        raise SystemExit(f"Missing or altered: {path}")
    print(f"Verified {name}")
print("Engine ready" if server.exists() else "Engine missing")
