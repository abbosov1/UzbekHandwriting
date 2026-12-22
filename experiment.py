"""Reproduce the local experiment with pinned public inputs."""
import hashlib, os, json, subprocess, sys, tempfile, threading
from pathlib import Path

BASE = ROOT = Path(__file__).resolve().parent
ASSETS=json.loads((ROOT/'sources.json').read_text())
LOCKS={key:threading.Lock() for key in ASSETS}

def verify(p, item):
    with p.open("rb") as stream:
        if hashlib.file_digest(stream, "sha256").hexdigest() != item["sha256"]:
            raise ValueError(f"Different asset revision: {p.name}")


def materialize(key, check=False):
    info = ASSETS[key]
    p = ROOT / key
    if not p.resolve().is_relative_to(ROOT):
        raise ValueError("Invalid local path")
    with LOCKS[key]:
        if p.is_file():
            if check:
                verify(p, info)
            return
        p.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=BASE) as tmp:
            target = Path(tmp) / "download"
            print("Downloading", key, flush=True)
            subprocess.run(["curl", "--proto", "=https", "--proto-redir", "=https", "-fLsS",
                            "--retry", "2", "--max-time", "1200", info["url"], "-o", str(target)], check=True)
            verify(target, info)
            target.replace(p)



if __name__=='__main__':
    for key in ASSETS:
        materialize(key,check=True)
    os.environ.setdefault('OMP_NUM_THREADS','2')
    os.environ.setdefault('OPENBLAS_NUM_THREADS','2')
    import handwriting
    result = handwriting.train()
    (ROOT/'runs').mkdir(exist_ok=True)
    (ROOT/'runs'/'report.json').write_text(json.dumps(result,indent=2,ensure_ascii=False,allow_nan=False))
    print(result['metrics'])
