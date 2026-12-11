"""Sponsor applications: stored in Postgres (DATABASE_URL) or a local SQLite file in development."""

from __future__ import annotations

import json
import os
import sqlite3
import time
import uuid
from collections import defaultdict, deque
from datetime import datetime, timezone
from pathlib import Path

from pydantic import BaseModel, EmailStr, Field, HttpUrl

DATABASE_URL = os.environ.get("DATABASE_URL", "")
SQLITE_PATH = Path(os.environ.get("SQLITE_PATH", Path(__file__).resolve().parent.parent / "dev.sqlite3"))

DDL = """
CREATE TABLE IF NOT EXISTS sponsor_applications (
  id TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  standard TEXT NOT NULL,
  organization TEXT NOT NULL,
  website TEXT,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL,
  country TEXT,
  org_type TEXT,
  sponsorship_type TEXT,
  message TEXT,
  language TEXT,
  status TEXT NOT NULL DEFAULT 'new',
  meta TEXT
)
"""


class SponsorApplication(BaseModel):
    standard: str = Field(default="rds", pattern=r"^[a-z0-9-]{2,20}$")
    organization: str = Field(min_length=2, max_length=200)
    website: HttpUrl | None = None
    contact_name: str = Field(min_length=2, max_length=200)
    email: EmailStr
    country: str | None = Field(default=None, max_length=80)
    org_type: str | None = Field(default=None, pattern=r"^(government|company|ngo|academia|foundation|individual|other)$")
    sponsorship_type: str | None = Field(default=None, pattern=r"^(financial|engineering|implementation|data|communications|other)$")
    message: str | None = Field(default=None, max_length=4000)
    language: str | None = Field(default=None, pattern=r"^(en|es)$")
    consent: bool = Field(description="Applicant agrees to be contacted about this application.")
    website_url_confirm: str | None = Field(default=None, description="Honeypot: must stay empty.")


def _connect():
    if DATABASE_URL.startswith(("postgres://", "postgresql://")):
        import psycopg

        return psycopg.connect(DATABASE_URL, autocommit=True), "%s"
    conn = sqlite3.connect(SQLITE_PATH)
    conn.isolation_level = None
    return conn, "?"


def init_db() -> None:
    conn, _ = _connect()
    try:
        conn.execute(DDL)
    finally:
        conn.close()


def save(app: SponsorApplication, meta: dict) -> str:
    rid = str(uuid.uuid4())
    row = (rid, datetime.now(timezone.utc).isoformat(), app.standard, app.organization,
           str(app.website) if app.website else None, app.contact_name, app.email, app.country,
           app.org_type, app.sponsorship_type, app.message, app.language, "new", json.dumps(meta))
    conn, ph = _connect()
    try:
        conn.execute(
            "INSERT INTO sponsor_applications (id, created_at, standard, organization, website, contact_name, email, "
            "country, org_type, sponsorship_type, message, language, status, meta) VALUES (" + ",".join([ph] * 14) + ")",
            row,
        )
    finally:
        conn.close()
    return rid


def list_all(limit: int = 200) -> list[dict]:
    conn, ph = _connect()
    try:
        cur = conn.execute(f"SELECT * FROM sponsor_applications ORDER BY created_at DESC LIMIT {ph}", (limit,))
        cols = [c[0] for c in cur.description]
        return [dict(zip(cols, r)) for r in cur.fetchall()]
    finally:
        conn.close()


def review(rid: str, status: str, sponsorship_type: str | None = None) -> bool:
    """Set an application's status (new | approved | rejected), optionally correcting its type."""
    conn, ph = _connect()
    try:
        if sponsorship_type:
            cur = conn.execute(f"UPDATE sponsor_applications SET status = {ph}, sponsorship_type = {ph} WHERE id = {ph}",
                               (status, sponsorship_type, rid))
        else:
            cur = conn.execute(f"UPDATE sponsor_applications SET status = {ph} WHERE id = {ph}", (status, rid))
        return cur.rowcount > 0
    finally:
        conn.close()


_hits: dict[str, deque] = defaultdict(deque)


def rate_limited(ip: str, max_per_hour: int = 5) -> bool:
    now = time.time()
    q = _hits[ip]
    while q and now - q[0] > 3600:
        q.popleft()
    if len(q) >= max_per_hour:
        return True
    q.append(now)
    return False
