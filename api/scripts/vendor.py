"""Download the pinned official schemas listed in app/registry.py into vendor/.

Usage: python scripts/vendor.py [--force]
Each version lands in vendor/<standard>/<version>/ with a SOURCE.json describing provenance.
"""

from __future__ import annotations

import io
import json
import shutil
import sys
import tarfile
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from app.registry import STANDARDS  # noqa: E402

VENDOR = ROOT / "vendor"
_tar_cache: dict[tuple[str, str], bytes] = {}


def fetch_tar(repo: str, ref: str) -> bytes:
    key = (repo, ref)
    if key not in _tar_cache:
        url = f"https://codeload.github.com/{repo}/tar.gz/{ref}"
        print(f"  downloading {repo}@{ref[:7]}")
        with urllib.request.urlopen(url, timeout=120) as r:  # noqa: S310 (fixed github host)
            _tar_cache[key] = r.read()
    return _tar_cache[key]


def main(force: bool) -> None:
    for std in STANDARDS.values():
        for v in std.versions:
            if not v.source:
                continue
            dest = VENDOR / std.id / v.version
            if dest.exists() and not force:
                continue
            print(f"{std.id} {v.version}")
            if dest.exists():
                shutil.rmtree(dest)
            dest.mkdir(parents=True)
            data = fetch_tar(v.source.repo, v.source.ref)
            with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tf:
                for m in tf.getmembers():
                    if not m.isfile():
                        continue
                    rel = m.name.split("/", 1)[1] if "/" in m.name else m.name
                    if not any(rel == inc or rel.startswith(inc + "/") for inc in v.source.include):
                        continue
                    if not rel.endswith((".json", ".yaml", ".yml")):
                        continue
                    if "/examples/" in f"/{rel}" or rel.startswith("schema/templates"):
                        continue
                    out = (dest / rel).resolve()
                    if not str(out).startswith(str(dest.resolve())):
                        continue  # path traversal guard
                    out.parent.mkdir(parents=True, exist_ok=True)
                    out.write_bytes(tf.extractfile(m).read())
            (dest / "SOURCE.json").write_text(json.dumps({
                "standard": std.id, "version": v.version, "repo": v.source.repo,
                "ref": v.source.ref, "label": v.source.label, "include": list(v.source.include),
                "license": std.license, "license_url": std.license_url,
            }, indent=2))


if __name__ == "__main__":
    main(force="--force" in sys.argv)
