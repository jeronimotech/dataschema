"""Where each standard is implemented.

Two layers:
  * seed  — data/implementations.seed.json, built from official public sources (see scripts/seed_implementations.py)
  * community — submissions with evidence, published only after a maintainer approves them.
"""

from __future__ import annotations

import json
import uuid
from datetime import datetime, timezone
from functools import lru_cache
from pathlib import Path

from .sponsors import DATABASE_URL, _connect

SEED = Path(__file__).resolve().parent.parent / "data" / "implementations.seed.json"
COMMUNITY_SOURCE = {"name": "dataschema.co community (reviewed)", "url": "https://dataschema.co", "license": "CC BY 4.0"}
MAX_FILE = 5 * 1024 * 1024
ALLOWED_MIME = {"image/jpeg", "image/png", "image/webp", "application/pdf"}

_BLOB = "BYTEA" if DATABASE_URL.startswith(("postgres://", "postgresql://")) else "BLOB"
DDL = f"""
CREATE TABLE IF NOT EXISTS implementation_submissions (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'new',
  standard TEXT NOT NULL,
  versions TEXT,
  organization TEXT NOT NULL,
  role TEXT,
  place TEXT NOT NULL,
  country TEXT,
  lat DOUBLE PRECISION NOT NULL,
  lon DOUBLE PRECISION NOT NULL,
  url TEXT,
  description TEXT,
  evidence_urls TEXT NOT NULL,
  evidence_file {_BLOB},
  evidence_filename TEXT,
  evidence_mime TEXT,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  language TEXT,
  reviewed_at TEXT,
  review_note TEXT,
  meta TEXT
)
"""

COLS = ("id", "created_at", "status", "standard", "versions", "organization", "role", "place", "country", "lat", "lon",
        "url", "description", "evidence_urls", "evidence_filename", "evidence_mime", "contact_name", "email", "language",
        "reviewed_at", "review_note")


def init_db() -> None:
    conn, _ = _connect()
    try:
        conn.execute(DDL)
    finally:
        conn.close()


@lru_cache(maxsize=1)
def _seed() -> tuple[str, list[dict]]:
    data = json.loads(SEED.read_text(encoding="utf-8"))
    return data["generated"], data["items"]


def _approved() -> list[dict]:
    conn, ph = _connect()
    try:
        cur = conn.execute(f"SELECT {', '.join(COLS)} FROM implementation_submissions WHERE status = {ph}", ("approved",))
        rows = [dict(zip(COLS, r)) for r in cur.fetchall()]
    finally:
        conn.close()
    return [{
        "id": f"community:{r['id']}", "standard": r["standard"], "organization": r["organization"], "name": r["role"],
        "place": r["place"], "country": r["country"], "lat": r["lat"], "lon": r["lon"], "url": r["url"],
        "versions": [v.strip() for v in (r["versions"] or "").split(",") if v.strip()] or None,
        "evidence_urls": json.loads(r["evidence_urls"]), "source": COMMUNITY_SOURCE, "community": True,
    } for r in rows]


def feature_collection(standard: str | None) -> dict:
    generated, seed = _seed()
    items = seed + _approved()
    if standard:
        items = [i for i in items if i["standard"] == standard]
    return {
        "type": "FeatureCollection",
        "metadata": {"seed_generated": generated, "count": len(items),
                     "sources": sorted({json.dumps(i["source"], sort_keys=True) for i in items})},
        "features": [{
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [i["lon"], i["lat"]]},
            "properties": {k: v for k, v in i.items() if k not in ("lat", "lon") and v is not None},
        } for i in items],
    }


def save_submission(fields: dict, file: tuple[bytes, str, str] | None, meta: dict) -> str:
    rid = str(uuid.uuid4())
    data, filename, mime = file if file else (None, None, None)
    row = {
        "id": rid, "created_at": datetime.now(timezone.utc).isoformat(), "status": "new",
        **fields, "evidence_urls": json.dumps(fields["evidence_urls"]),
        "evidence_file": data, "evidence_filename": filename, "evidence_mime": mime, "meta": json.dumps(meta),
    }
    keys = list(row)
    conn, ph = _connect()
    try:
        conn.execute(f"INSERT INTO implementation_submissions ({', '.join(keys)}) VALUES ({', '.join([ph] * len(keys))})",
                     tuple(row[k] for k in keys))
    finally:
        conn.close()
    return rid


def list_submissions(status: str | None) -> list[dict]:
    conn, ph = _connect()
    try:
        q = f"SELECT {', '.join(COLS)} FROM implementation_submissions"
        args: tuple = ()
        if status:
            q += f" WHERE status = {ph}"
            args = (status,)
        cur = conn.execute(q + " ORDER BY created_at DESC LIMIT 500", args)
        rows = [dict(zip(COLS, r)) for r in cur.fetchall()]
    finally:
        conn.close()
    for r in rows:
        r["evidence_urls"] = json.loads(r["evidence_urls"])
        r["has_file"] = bool(r["evidence_filename"])
    return rows


def get_file(rid: str) -> tuple[bytes, str, str] | None:
    conn, ph = _connect()
    try:
        cur = conn.execute(f"SELECT evidence_file, evidence_filename, evidence_mime FROM implementation_submissions WHERE id = {ph}", (rid,))
        r = cur.fetchone()
    finally:
        conn.close()
    if not r or r[0] is None:
        return None
    return bytes(r[0]), r[1], r[2]


def review(rid: str, decision: str, note: str | None) -> bool:
    conn, ph = _connect()
    try:
        cur = conn.execute(
            f"UPDATE implementation_submissions SET status = {ph}, reviewed_at = {ph}, review_note = {ph} WHERE id = {ph}",
            ("approved" if decision == "approve" else "rejected", datetime.now(timezone.utc).isoformat(), note, rid),
        )
        return cur.rowcount > 0
    finally:
        conn.close()
