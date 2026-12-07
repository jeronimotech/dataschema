from __future__ import annotations

from typing import Any

from jsonschema.exceptions import best_match  # noqa: F401  (kept for future summaries)

from .registry import Standard, Version
from .store import get_validator

MAX_ERRORS = 200


def _pointer(path) -> str:
    return "/" + "/".join(str(p) for p in path) if path else "/"


def _items_to_validate(doc: Any, doc_type: str) -> list[tuple[str, Any]]:
    """Validate a single object, a list of objects, or an envelope holding a list.

    OpenAPI *models* (MDS 2.x, CDS) describe single objects, but people usually paste
    API responses. Accept: an object; a list; or an object with a list under `data`
    or under the plural of the document type (e.g. `trips`, `curb_events`).
    """
    if isinstance(doc, list):
        return [(f"/{i}", item) for i, item in enumerate(doc)]
    if isinstance(doc, dict):
        leaf = doc_type.split("/")[-1].replace("-", "_")
        for key in ("data", f"{leaf}s", leaf.replace("_status", "_statuses")):
            val = doc.get(key)
            if isinstance(val, list) and val and isinstance(val[0], dict):
                return [(f"/{key}/{i}", item) for i, item in enumerate(val)]
            if key == "data" and isinstance(val, dict):
                for k2, v2 in val.items():
                    if isinstance(v2, list) and v2 and isinstance(v2[0], dict):
                        return [(f"/data/{k2}/{i}", item) for i, item in enumerate(v2)]
    return [("", doc)]


def validate_document(std: Standard, ver: Version, doc_type: str, doc: Any, unwrap: bool) -> dict:
    validator, schema_path = get_validator(std, ver, doc_type)
    targets = _items_to_validate(doc, doc_type) if (unwrap and ver.kind == "openapi-models") else [("", doc)]
    errors = []
    for prefix, item in targets:
        for err in validator.iter_errors(item):
            errors.append({
                "path": prefix + (_pointer(err.absolute_path) if err.absolute_path else "") or "/",
                "message": err.message[:500],
                "validator": err.validator,
                "schema_path": "/".join(str(p) for p in err.absolute_schema_path),
            })
            if len(errors) >= MAX_ERRORS:
                break
    return {
        "valid": not errors,
        "standard": std.id,
        "version": ver.version,
        "doc_type": doc_type,
        "items_checked": len(targets),
        "error_count": len(errors),
        "errors": errors,
        "truncated": len(errors) >= MAX_ERRORS,
        "schema": {
            "file": schema_path.name,
            "source": (f"https://github.com/{ver.source.repo}/tree/{ver.source.ref}" if ver.source else None),
            "ref": ver.source.label if ver.source else None,
        },
    }
