"""First-party, cookieless analytics.

* Web: page views and events sent by the site's tracker to POST /v1/collect.
* API: every request is recorded by a middleware (route, standard, version, doc type, validation result, latency).
* Visitors: a daily-rotating salted hash of (IP, user agent). Raw IPs are never stored and hashes cannot be
  linked across days, so no cookie or consent banner is needed.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
import secrets
from datetime import date, datetime, timedelta, timezone
from urllib.parse import urlparse

from .sponsors import _connect

DDL = [
    """CREATE TABLE IF NOT EXISTS web_events (
      ts TEXT NOT NULL, day TEXT NOT NULL, kind TEXT NOT NULL, name TEXT, site TEXT, path TEXT, lang TEXT,
      referrer TEXT, device TEXT, browser TEXT, visitor TEXT, props TEXT)""",
    "CREATE INDEX IF NOT EXISTS web_events_day ON web_events (day)",
    """CREATE TABLE IF NOT EXISTS api_requests (
      ts TEXT NOT NULL, day TEXT NOT NULL, method TEXT, route TEXT, standard TEXT, version TEXT, doc_type TEXT,
      status INTEGER, valid INTEGER, duration_ms INTEGER, client TEXT, visitor TEXT)""",
    "CREATE INDEX IF NOT EXISTS api_requests_day ON api_requests (day)",
]

_SECRET = (os.environ.get("ADMIN_TOKEN") or secrets.token_hex(16)).encode()
BOT = re.compile(r"bot|crawl|spider|slurp|preview|headless|monitor|uptime|curl|wget|python-requests|httpx", re.I)


def init_db() -> None:
    conn, _ = _connect()
    try:
        for stmt in DDL:
            conn.execute(stmt)
    finally:
        conn.close()


def visitor_hash(ip: str, ua: str, day: str) -> str:
    salt = hmac.new(_SECRET, day.encode(), hashlib.sha256).digest()  # rotates daily, never stored
    return hashlib.sha256(salt + ip.encode() + ua.encode()).hexdigest()[:16]


def device_of(ua: str) -> str:
    if re.search(r"iPad|Tablet", ua):
        return "tablet"
    return "mobile" if re.search(r"Mobi|Android|iPhone", ua) else "desktop"


def browser_of(ua: str) -> str:
    for name, pat in (("Edge", r"Edg/"), ("Opera", r"OPR/"), ("Samsung", r"SamsungBrowser"), ("Chrome", r"Chrome/"),
                      ("Firefox", r"Firefox/"), ("Safari", r"Safari/")):
        if re.search(pat, ua):
            return name
    return "Other"


def _now() -> tuple[str, str]:
    n = datetime.now(timezone.utc)
    return n.isoformat(timespec="seconds"), n.date().isoformat()


def record_web(payload: dict, ip: str, ua: str) -> bool:
    if BOT.search(ua or "") or not ua:
        return False
    kind = payload.get("type")
    if kind not in ("pageview", "event"):
        return False
    ts, day = _now()
    ref = str(payload.get("referrer") or "")
    ref_host = urlparse(ref).hostname or "" if ref.startswith("http") else ""
    if ref_host.endswith("dataschema.co") or ref_host in ("localhost",):
        ref_host = ""  # internal navigation is not a referrer
    props = payload.get("props") if isinstance(payload.get("props"), dict) else None
    row = (ts, day, kind, str(payload.get("name") or "pageview")[:80], str(payload.get("site") or "")[:20],
           str(payload.get("path") or "")[:300], str(payload.get("lang") or "")[:5], ref_host[:120],
           device_of(ua), browser_of(ua), visitor_hash(ip, ua, day),
           json.dumps(props, ensure_ascii=False)[:1000] if props else None)
    conn, ph = _connect()
    try:
        conn.execute(f"INSERT INTO web_events VALUES ({','.join([ph] * 12)})", row)
    finally:
        conn.close()
    return True


ROUTE_PARTS = re.compile(r"^/v1/(validate|convert|standards|implementations|sponsor-applications)(?:/([^/?]+))?(?:/([^/?]+))?(?:/(.+))?")


def record_api(method: str, path: str, status: int, duration_ms: int, valid: bool | None, ip: str, ua: str, client: str) -> None:
    m = ROUTE_PARTS.match(path)
    if not m or path.startswith("/v1/implementations/submissions") and method == "GET":
        return  # only public API surface; admin reads are not usage
    group, a, b, c = m.groups()
    standard = version = doc_type = None
    route = f"/v1/{group}"
    if group == "validate":
        standard, version, doc_type = a, b, c
        route = "/v1/validate"
    elif group == "convert":
        route = f"/v1/convert/{a}"
    elif group == "standards" and a:
        standard, version = a, b
        route = "/v1/standards/{id}" + ("/{version}/types" if b else "")
    elif group == "implementations":
        route = "/v1/implementations" + ("/submissions" if a == "submissions" else "")
    ts, day = _now()
    row = (ts, day, method, route, standard, version, (doc_type or "")[:80] or None, status,
           None if valid is None else int(valid), duration_ms, client, visitor_hash(ip, ua, day))
    conn, ph = _connect()
    try:
        conn.execute(f"INSERT INTO api_requests VALUES ({','.join([ph] * 12)})", row)
    finally:
        conn.close()


# ------------------------------------------------------------------ reporting

def _q(conn, ph, sql: str, args: tuple) -> list[tuple]:
    return conn.execute(sql.replace("?", ph), args).fetchall()


def report(days: int) -> dict:
    start = (date.today() - timedelta(days=days - 1)).isoformat()
    prev_start = (date.today() - timedelta(days=2 * days - 1)).isoformat()
    conn, ph = _connect()
    try:
        q = lambda sql, *a: _q(conn, ph, sql, a or (start,))  # noqa: E731
        pv = "kind = 'pageview'"
        totals = {
            "pageviews": q(f"SELECT COUNT(*) FROM web_events WHERE {pv} AND day >= ?")[0][0],
            "visitors": q(f"SELECT COUNT(DISTINCT visitor || day) FROM web_events WHERE {pv} AND day >= ?")[0][0],
            "events": q("SELECT COUNT(*) FROM web_events WHERE kind = 'event' AND day >= ?")[0][0],
            "api_calls": q("SELECT COUNT(*) FROM api_requests WHERE day >= ?")[0][0],
            "validations": q("SELECT COUNT(*) FROM api_requests WHERE route = '/v1/validate' AND day >= ?")[0][0],
            "valid": q("SELECT COUNT(*) FROM api_requests WHERE route = '/v1/validate' AND valid = 1 AND day >= ?")[0][0],
            "conversions": q("SELECT COUNT(*) FROM api_requests WHERE substr(route, 1, 12) = '/v1/convert/' AND day >= ?")[0][0],
            "api_clients": q("SELECT COUNT(DISTINCT visitor || day) FROM api_requests WHERE client = 'external' AND day >= ?")[0][0],
            "sponsor_applications": q("SELECT COUNT(*) FROM sponsor_applications WHERE created_at >= ?")[0][0],
            "implementation_reports": q("SELECT COUNT(*) FROM implementation_submissions WHERE created_at >= ?")[0][0],
        }
        previous = {
            "pageviews": q(f"SELECT COUNT(*) FROM web_events WHERE {pv} AND day >= ? AND day < ?", prev_start, start)[0][0],
            "visitors": q(f"SELECT COUNT(DISTINCT visitor || day) FROM web_events WHERE {pv} AND day >= ? AND day < ?", prev_start, start)[0][0],
            "validations": q("SELECT COUNT(*) FROM api_requests WHERE route = '/v1/validate' AND day >= ? AND day < ?", prev_start, start)[0][0],
            "api_calls": q("SELECT COUNT(*) FROM api_requests WHERE day >= ? AND day < ?", prev_start, start)[0][0],
        }
        web_daily = {d: (p, v) for d, p, v in q(f"SELECT day, COUNT(*), COUNT(DISTINCT visitor) FROM web_events WHERE {pv} AND day >= ? GROUP BY day")}
        api_daily = {d: (n, val, inv) for d, n, val, inv in q(
            "SELECT day, COUNT(*), SUM(CASE WHEN valid = 1 THEN 1 ELSE 0 END), SUM(CASE WHEN valid = 0 THEN 1 ELSE 0 END) "
            "FROM api_requests WHERE route = '/v1/validate' AND day >= ? GROUP BY day")}
        calls_daily = {d: n for d, n in q("SELECT day, COUNT(*) FROM api_requests WHERE day >= ? GROUP BY day")}
        series = []
        for i in range(days):
            d = (date.today() - timedelta(days=days - 1 - i)).isoformat()
            p, v = web_daily.get(d, (0, 0))
            n, val, inv = api_daily.get(d, (0, 0, 0))
            series.append({"day": d, "pageviews": p, "visitors": v, "validations": n, "valid": val or 0,
                           "invalid": inv or 0, "api_calls": calls_daily.get(d, 0)})

        def top(sql: str, n: int = 10) -> list[dict]:
            return [{"key": k if k not in (None, "") else "—", "count": c} for k, c in q(sql + f" LIMIT {n}")]

        breakdowns = {
            "sites": top(f"SELECT site, COUNT(*) c FROM web_events WHERE {pv} AND day >= ? GROUP BY site ORDER BY c DESC"),
            "pages": top(f"SELECT site || ' ' || path, COUNT(*) c FROM web_events WHERE {pv} AND day >= ? GROUP BY site, path ORDER BY c DESC", 15),
            "referrers": top(f"SELECT referrer, COUNT(*) c FROM web_events WHERE {pv} AND day >= ? AND referrer <> '' GROUP BY referrer ORDER BY c DESC"),
            "languages": top(f"SELECT lang, COUNT(*) c FROM web_events WHERE {pv} AND day >= ? GROUP BY lang ORDER BY c DESC"),
            "devices": top(f"SELECT device, COUNT(*) c FROM web_events WHERE {pv} AND day >= ? GROUP BY device ORDER BY c DESC"),
            "browsers": top(f"SELECT browser, COUNT(*) c FROM web_events WHERE {pv} AND day >= ? GROUP BY browser ORDER BY c DESC"),
            "events": top("SELECT name, COUNT(*) c FROM web_events WHERE kind = 'event' AND day >= ? GROUP BY name ORDER BY c DESC", 15),
            "clicks": top("SELECT props, COUNT(*) c FROM web_events WHERE kind = 'event' AND name = 'click' AND day >= ? GROUP BY props ORDER BY c DESC", 15),
            "validations_by_standard": top("SELECT standard || ' ' || version, COUNT(*) c FROM api_requests WHERE route = '/v1/validate' AND day >= ? GROUP BY standard, version ORDER BY c DESC", 15),
            "validations_by_type": top("SELECT standard || ' · ' || doc_type, COUNT(*) c FROM api_requests WHERE route = '/v1/validate' AND day >= ? GROUP BY standard, doc_type ORDER BY c DESC", 15),
            "api_routes": top("SELECT route, COUNT(*) c FROM api_requests WHERE day >= ? GROUP BY route ORDER BY c DESC"),
            "api_clients": top("SELECT client, COUNT(*) c FROM api_requests WHERE day >= ? GROUP BY client ORDER BY c DESC"),
        }
        for row in breakdowns["clicks"]:
            try:
                p = json.loads(row["key"])
                row["key"] = f"{p.get('label') or ''} → {p.get('href') or ''}".strip()
            except (TypeError, ValueError):
                pass
        valid_rate = {k: (v, n) for k, n, v in q(
            "SELECT standard, COUNT(*), SUM(CASE WHEN valid = 1 THEN 1 ELSE 0 END) FROM api_requests "
            "WHERE route = '/v1/validate' AND day >= ? AND valid IS NOT NULL GROUP BY standard")}
        latency = q("SELECT route, AVG(duration_ms), MAX(duration_ms) FROM api_requests WHERE day >= ? GROUP BY route ORDER BY 2 DESC")
    finally:
        conn.close()
    return {
        "range": {"days": days, "from": start, "to": date.today().isoformat()},
        "totals": totals,
        "previous": previous,
        "series": series,
        "breakdowns": breakdowns,
        "valid_rate": [{"standard": k, "valid": v or 0, "total": n} for k, (v, n) in sorted(valid_rate.items(), key=lambda x: -x[1][1])],
        "latency": [{"route": r, "avg_ms": round(a or 0), "max_ms": m} for r, a, m in latency],
    }
