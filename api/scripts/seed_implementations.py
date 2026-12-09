"""Build api/data/implementations.seed.json from official, attributable public sources.

Sources
  GTFS, GBFS  Mobility Database catalog (MobilityData, Apache-2.0) — active feeds, bounding-box centre
  WZDx        U.S. DOT WZDx Feed Registry (data.transportation.gov, dataset 69qe-yiui) — active feeds
  MDS         OMF agencies.csv (CC BY 4.0) — cities geocoded once with OpenStreetMap Nominatim
  RDS         Declared by the RDS maintainers

Usage: python scripts/seed_implementations.py   (writes data/implementations.seed.json)
Re-run to refresh; the output is committed so builds stay reproducible.
"""

from __future__ import annotations

import csv
import io
import json
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "implementations.seed.json"
MAX_SPAN_DEG = 20
UA = {"User-Agent": "dataschema.co-seed/1.0 (+https://dataschema.co)"}

MDB = {"name": "Mobility Database (MobilityData)", "url": "https://mobilitydatabase.org", "license": "Apache-2.0"}
WZDX = {"name": "U.S. DOT WZDx Feed Registry", "url": "https://data.transportation.gov/d/69qe-yiui", "license": "Public domain (U.S. Government)"}
OMF = {"name": "OMF MDS agencies.csv", "url": "https://github.com/openmobilityfoundation/mobility-data-specification/blob/main/agencies.csv", "license": "CC BY 4.0"}
RDS = {"name": "RDS maintainers", "url": "https://rds.dataschema.co", "license": "CC BY 4.0"}


def get(url: str) -> bytes:
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=120) as r:  # noqa: S310 (fixed public hosts)
        return r.read()


def mobility_database() -> list[dict]:
    rows = csv.DictReader(io.StringIO(get("https://files.mobilitydatabase.org/feeds_v2.csv").decode("utf-8")))
    out = []
    for r in rows:
        if r["data_type"] not in ("gtfs", "gbfs") or r["status"] not in ("active", ""):
            continue
        try:
            la0, la1 = float(r["location.bounding_box.minimum_latitude"]), float(r["location.bounding_box.maximum_latitude"])
            lo0, lo1 = float(r["location.bounding_box.minimum_longitude"]), float(r["location.bounding_box.maximum_longitude"])
        except ValueError:
            continue
        if la1 - la0 > MAX_SPAN_DEG or lo1 - lo0 > MAX_SPAN_DEG:
            continue  # national/continental or malformed coverage: its centre is not a meaningful place
        lat, lon = (la0 + la1) / 2, (lo0 + lo1) / 2
        place = ", ".join(x for x in (r["location.municipality"], r["location.subdivision_name"]) if x)
        out.append({
            "id": f"mdb:{r['id']}",
            "standard": r["data_type"],
            "organization": r["provider"].strip()[:200],
            "name": (r["name"] or "").strip()[:200] or None,
            "place": place or None,
            "country": r["location.country_code"] or None,
            "lat": round(lat, 5), "lon": round(lon, 5),
            "url": f"https://mobilitydatabase.org/feeds/{r['id']}",
            "source": MDB,
        })
    return out


def wzdx_registry() -> list[dict]:
    data = json.loads(get("https://data.transportation.gov/resource/69qe-yiui.json?active=true&$limit=500"))
    out = []
    for r in data:
        geo = r.get("geocoded_column") or {}
        if geo.get("type") != "Point":
            continue
        lon, lat = geo["coordinates"]
        out.append({
            "id": f"wzdx:{r.get('feedname') or r.get('issuingorganization')}",
            "standard": "wzdx",
            "organization": r.get("issuingorganization"),
            "name": r.get("feedname"),
            "place": (r.get("state") or "").title() or None,
            "country": "US",
            "versions": [r["version"]] if r.get("version") else None,
            "lat": round(lat, 5), "lon": round(lon, 5),
            # The registry's feed URLs can embed access tokens: link to the registry, never to the feed.
            "url": WZDX["url"],
            "source": WZDX,
        })
    return out


def geocode(q: str) -> tuple[float, float] | None:
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode({"q": q, "format": "json", "limit": 1})
    res = json.loads(get(url))
    time.sleep(1.1)  # Nominatim usage policy: max 1 request per second
    return (float(res[0]["lat"]), float(res[0]["lon"])) if res else None


def mds_agencies() -> list[dict]:
    raw = get("https://raw.githubusercontent.com/openmobilityfoundation/mobility-data-specification/main/agencies.csv").decode("utf-8")
    out = []
    for r in csv.DictReader(io.StringIO(raw)):
        q = ", ".join(x for x in (r["agency_city"], r["agency_state"], r["agency_country_iso_code"]) if x)
        pt = geocode(q)
        if not pt:
            print("  not geocoded:", q)
            continue
        out.append({
            "id": f"mds:{r['agency_id']}",
            "standard": "mds",
            "organization": r["agency_name"],
            "name": None,
            "place": ", ".join(x for x in (r["agency_city"], r["agency_state"]) if x),
            "country": r["agency_country_iso_code"],
            "lat": round(pt[0], 5), "lon": round(pt[1], 5),
            "url": r["department_url"] or OMF["url"],
            "source": OMF,
        })
    return out


def rds_declared() -> list[dict]:
    bogota = (4.711, -74.0721)  # city centre; both entries are city-level
    base = {"standard": "rds", "place": "Bogotá", "country": "CO", "source": RDS, "versions": ["0.1"]}
    return [
        {**base, "id": "rds:multando", "organization": "Multando", "name": "Client (open source)", "lat": bogota[0], "lon": bogota[1], "url": "https://multando.com"},
        {**base, "id": "rds:salvajes-en-la-via", "organization": "Secretaría Distrital de Movilidad de Bogotá",
         "name": "Salvajes en la Vía (receiver for co.bogota)", "lat": 4.7085, "lon": -74.0752, "url": "https://www.movilidadbogota.gov.co"},
    ]


def main() -> None:
    items: list[dict] = []
    for label, fn in (("RDS", rds_declared), ("WZDx", wzdx_registry), ("Mobility Database", mobility_database), ("MDS", mds_agencies)):
        got = fn()
        print(f"{label}: {len(got)}")
        items += got
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"generated": date.today().isoformat(), "items": items}, ensure_ascii=False, separators=(",", ":")))
    print("wrote", OUT, f"{OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
