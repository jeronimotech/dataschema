"""Loads schemas (JSON or YAML, local files or pinned vendored copies) and builds validators.

Resolution strategy for $ref:
  * relative refs resolve against the referring file (file:// URIs);
  * absolute http(s) refs are mapped to a vendored file with the same basename in the
    same version directory (WZDx / GBFS publish absolute $ids that point at GitHub);
  * RDS refs (https://rds.dataschema.co/schemas/...) map to specs/rds/schemas/.
Nothing is fetched from the network at validation time.
"""

from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path
from urllib.parse import unquote, urlparse

import yaml
from jsonschema import Draft202012Validator, FormatChecker, validators
from referencing import Registry, Resource
from referencing.exceptions import NoSuchResource
from referencing.jsonschema import DRAFT202012, specification_with

from .registry import Standard, Version

API_ROOT = Path(__file__).resolve().parent.parent
VENDOR = Path(os.environ.get("VENDOR_DIR", API_ROOT / "vendor"))
SPECS = Path(os.environ.get("SPECS_DIR", API_ROOT.parent / "specs"))
BUILTIN = API_ROOT / "app" / "schemas"

# Keys that are OpenAPI/Stoplight annotations, not JSON Schema; harmless but noisy.
_STRIP = {"x-stoplight", "x-tags", "x-examples"}


def _load_file(path: Path):
    text = path.read_text(encoding="utf-8")
    data = yaml.safe_load(text) if path.suffix in (".yaml", ".yml") else json.loads(text)
    return _strip(data)


def _strip(node):
    if isinstance(node, dict):
        return {k: _strip(v) for k, v in node.items() if k not in _STRIP}
    if isinstance(node, list):
        return [_strip(v) for v in node]
    return node


def version_dir(std: Standard, ver: Version) -> Path:
    if std.id == "rds":
        return SPECS / "rds" / "schemas" / ver.version
    if ver.kind == "builtin":
        return BUILTIN / std.id / ver.version
    return VENDOR / std.id / ver.version


def _model_root(std: Standard, ver: Version) -> Path:
    base = version_dir(std, ver)
    if ver.source and len(ver.source.include) == 1:
        return base / ver.source.include[0]
    return base


def list_doc_types(std: Standard, ver: Version) -> dict[str, Path]:
    """Map of document-type id -> schema file for a standard version."""
    if ver.kind == "gtfs-zip":
        return {}
    root = _model_root(std, ver)
    if not root.exists():
        return {}
    out: dict[str, Path] = {}
    for p in sorted(root.rglob("*")):
        if p.suffix not in (".json", ".yaml", ".yml") or p.name == "SOURCE.json":
            continue
        rel = p.relative_to(root).with_suffix("").as_posix()
        if std.id in ("mds",) and ver.kind == "openapi-models":
            # data-types are building blocks, not documents
            if rel.startswith("data-types/"):
                continue
        if std.id == "rds" and rel == "common":
            continue
        out[rel] = p
    return out


def _make_retriever(base: Path):
    by_name: dict[str, Path] = {}
    for p in base.rglob("*"):
        if p.is_file() and p.suffix in (".json", ".yaml", ".yml"):
            by_name.setdefault(p.name, p)

    rds_dir = SPECS / "rds" / "schemas"

    def retrieve(uri: str):
        parsed = urlparse(uri)
        path: Path | None = None
        if parsed.scheme == "file":
            path = Path(unquote(parsed.path))
        elif parsed.netloc == "rds.dataschema.co" and parsed.path.startswith("/schemas/"):
            path = rds_dir / parsed.path.removeprefix("/schemas/")
        elif parsed.scheme in ("http", "https"):
            path = by_name.get(Path(parsed.path).name)
        if not path or not path.exists():
            raise NoSuchResource(ref=uri)
        contents = _load_file(path)
        dialect = contents.get("$schema") if isinstance(contents, dict) else None
        spec = specification_with(dialect, default=DRAFT202012) if dialect else DRAFT202012
        return Resource(contents=contents, specification=spec)

    return retrieve


@lru_cache(maxsize=512)
def get_validator(std: Standard, ver: Version, doc_type: str):
    docs = list_doc_types(std, ver)
    if doc_type not in docs:
        raise KeyError(f"Unknown document type '{doc_type}' for {std.id} {ver.version}. Available: {sorted(docs)}")
    path = docs[doc_type]
    schema = _load_file(path)
    if isinstance(schema, dict):
        # Root id = the file URI, so relative refs resolve next to it (unless the schema declares its own $id).
        schema = {**schema}
        schema.setdefault("$id", path.resolve().as_uri())
        if ver.kind == "openapi-models":
            schema["$schema"] = "https://json-schema.org/draft/2020-12/schema"  # OpenAPI 3.1 dialect
    registry = Registry(retrieve=_make_retriever(version_dir(std, ver)))
    cls = validators.validator_for(schema, default=Draft202012Validator)
    return cls(schema, registry=registry, format_checker=FormatChecker()), path
