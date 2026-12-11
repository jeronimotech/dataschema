import copy
import io
import json
import zipfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app

EX = Path(__file__).resolve().parents[2] / "specs" / "rds" / "examples" / "0.1"
client = TestClient(app)


def load(name):
    return json.loads((EX / name).read_text())


def post(path, body, **kw):
    return client.post(path, content=json.dumps(body), headers={"content-type": "application/json"}, **kw)


# ------------------------------------------------------------------ catalogue

def test_catalogue_lists_multiple_versions():
    data = client.get("/v1/standards").json()["data"]
    by_id = {s["id"]: s for s in data}
    assert {"rds", "mds", "cds", "gbfs", "gtfs", "wzdx", "open311"} <= set(by_id)
    assert {"1.0.0", "1.1.0", "1.2.0", "2.0"} <= {v["version"] for v in by_id["mds"]["versions"]}
    assert {"1.0", "1.1"} <= {v["version"] for v in by_id["cds"]["versions"]}
    assert len(by_id["gbfs"]["versions"]) >= 8


def test_types_endpoint():
    types = {t["doc_type"] for t in client.get("/v1/standards/mds/1.2.0/types").json()["data"]}
    assert "provider/trips" in types


# ------------------------------------------------------------------ RDS

@pytest.mark.parametrize("doc_type,file", [
    ("report", "report.traffic.json"),
    ("status-event", "status-event.resolved.json"),
    ("public-report", "public-report.json"),
])
def test_rds_examples_are_valid(doc_type, file):
    r = post(f"/v1/validate/rds/0.1/{doc_type}", load(file)).json()
    assert r["valid"], r["errors"]


def test_rds_public_report_rejects_personal_data():
    doc = load("public-report.json")
    doc["plate"] = "ABC123"
    r = post("/v1/validate/rds/0.1/public-report", doc).json()
    assert not r["valid"]


def test_rds_resolved_requires_outcome():
    doc = load("status-event.resolved.json")
    del doc["outcome"]
    r = post("/v1/validate/rds/0.1/status-event", doc).json()
    assert not r["valid"]
    assert any("outcome" in e["message"] for e in r["errors"])


def test_rds_bad_category_and_timestamp():
    doc = load("report.traffic.json")
    doc["category"]["code"] = "Traffic Parking"
    doc["occurred_at"] = "2026-12-07 08:12"
    r = post("/v1/validate/rds/0.1/report", doc).json()
    paths = {e["path"] for e in r["errors"]}
    assert "/category/code" in paths and "/occurred_at" in paths


# ------------------------------------------------------------------ multi-version

GBFS_V2_STATION_STATUS = {
    "last_updated": 1765122000,
    "ttl": 60,
    "version": "2.3",
    "data": {"stations": [{
        "station_id": "s1", "num_bikes_available": 3, "num_docks_available": 7,
        "is_installed": True, "is_renting": True, "is_returning": True, "last_reported": 1765121990,
    }]},
}


def test_same_document_differs_across_versions():
    v23 = post("/v1/validate/gbfs/2.3/station_status", GBFS_V2_STATION_STATUS).json()
    assert v23["valid"], v23["errors"]
    v30 = post("/v1/validate/gbfs/3.0/station_status", GBFS_V2_STATION_STATUS).json()
    assert not v30["valid"]  # 3.0 uses RFC 3339 timestamps and renamed fields


def test_unknown_version_is_404():
    assert post("/v1/validate/gbfs/9.9/station_status", {}).status_code == 404


def test_mds2_unwraps_envelope():
    trip = {"provider_id": "not-a-uuid"}
    r = post("/v1/validate/mds/2.0/trip", {"version": "2.0", "trips": [trip, trip]}).json()
    assert r["items_checked"] == 2 and not r["valid"]


# ------------------------------------------------------------------ Open311

def test_open311_roundtrip():
    sr = load("open311.service-request.json")
    v = post("/v1/validate/open311/georeport-v2/service-request", sr).json()
    assert v["valid"], v["errors"]
    out = post("/v1/convert/open311-to-rds", {
        "service_request": sr, "jurisdiction_id": "co.bogota", "client_id": "multando",
        "category_map": {"BIKE_LANE_PARKING": "traffic.parking.bike_lane"},
    }).json()
    assert out["validation"]["valid"], out["validation"]["errors"]
    assert out["result"]["category"]["code"] == "traffic.parking.bike_lane"
    assert any("sha256" in w for w in out["warnings"])

    back = post("/v1/convert/rds-to-open311", {"report": load("report.traffic.json")}).json()
    assert back["validation"]["post_service_request"]["valid"], back["validation"]
    assert back["validation"]["service_request"]["valid"], back["validation"]
    assert "plate" not in json.dumps(back["result"]).lower() or "ABC123" not in json.dumps(back["result"])


def test_open311_requires_location():
    r = post("/v1/validate/open311/georeport-v2/service-request", {"service_code": "X"}).json()
    assert not r["valid"]


# ------------------------------------------------------------------ CDS

def test_rds_to_cds_and_back():
    report = copy.deepcopy(load("report.traffic.json"))
    report["location"]["place_ref"] = {"system": "cds:curb_zone", "id": "8a1f2b3c-0000-4000-8000-000000000001"}
    out = post("/v1/convert/rds-to-cds-event", {"report": report}).json()
    assert out["validation"]["valid"], out["validation"]["errors"]
    assert "vehicle_license_plate" not in out["result"]
    out_p = post("/v1/convert/rds-to-cds-event", {"report": report, "include_plate": True}).json()
    assert out_p["result"]["vehicle_license_plate"] == "ABC123"
    assert out_p["result"]["vehicle_license_plate_confidence"] == 97

    citation = {**out["result"], "event_type": "citation_issued", "enforcement": {
        "enforcement_id": "123e4567-e89b-12d3-a456-426614174000", "citation_id": "C-1", "is_warning": False,
        "violations": [{"violation_code": "C02"}]}}
    st = client.post("/v1/convert/cds-event-to-rds-status", params={"report_id": report["id"]},
                     content=json.dumps(citation), headers={"content-type": "application/json"}).json()
    assert st["validation"]["valid"], st["validation"]["errors"]
    assert st["result"]["outcome"]["type"] == "citation_issued"


# ------------------------------------------------------------------ GTFS

def _zip(files):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as z:
        for k, v in files.items():
            z.writestr(k, v)
    return buf.getvalue()


GOOD = {
    "agency.txt": "agency_id,agency_name,agency_url,agency_timezone\nA,Agencia,https://x.co,America/Bogota\n",
    "stops.txt": "stop_id,stop_name,stop_lat,stop_lon\nS1,Uno,4.6,-74.06\nS2,Dos,4.61,-74.07\n",
    "routes.txt": "route_id,agency_id,route_short_name,route_type\nR1,A,1,3\n",
    "trips.txt": "route_id,service_id,trip_id\nR1,WK,T1\n",
    "stop_times.txt": "trip_id,arrival_time,departure_time,stop_id,stop_sequence\nT1,08:00:00,08:00:00,S1,1\nT1,08:10:00,08:10:00,S2,2\n",
    "calendar.txt": "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nWK,1,1,1,1,1,0,0,20260101,20261231\n",
}


def test_gtfs_valid_and_invalid():
    ok = client.post("/v1/validate/gtfs/schedule", files={"file": ("f.zip", _zip(GOOD))}).json()
    assert ok["valid"], ok["issues"]
    bad = dict(GOOD)
    bad["trips.txt"] = "route_id,service_id,trip_id\nR9,WK,T1\n"
    del bad["agency.txt"]
    r = client.post("/v1/validate/gtfs/schedule", files={"file": ("f.zip", _zip(bad))}).json()
    msgs = " ".join(i["message"] for i in r["issues"])
    assert not r["valid"] and "Required file missing" in msgs and "not found in route_id" in msgs


# ------------------------------------------------------------------ sponsors

def test_sponsor_application(tmp_path, monkeypatch):
    from app import sponsors
    monkeypatch.setattr(sponsors, "SQLITE_PATH", tmp_path / "t.sqlite3")
    sponsors.init_db()
    body = {"organization": "Ciudad X", "contact_name": "Ana", "email": "ana@example.org", "consent": True,
            "org_type": "government", "sponsorship_type": "implementation", "language": "es"}
    r = post("/v1/sponsor-applications", body)
    assert r.status_code == 201, r.text
    assert len(sponsors.list_all()) == 1
    assert client.get("/v1/sponsor-applications").status_code == 401


# ------------------------------------------------------------------ implementations map

def test_implementations_seed_and_review_flow(tmp_path, monkeypatch):
    from app import implementations, sponsors
    monkeypatch.setattr(sponsors, "SQLITE_PATH", tmp_path / "m.sqlite3")
    monkeypatch.setenv("ADMIN_TOKEN", "secret")
    implementations.init_db()

    fc = client.get("/v1/implementations", params={"standard": "rds"}).json()
    assert fc["type"] == "FeatureCollection" and fc["metadata"]["count"] >= 2
    assert all(f["properties"]["standard"] == "rds" for f in fc["features"])
    assert client.get("/v1/implementations").json()["metadata"]["count"] > 1000  # seeded GTFS/GBFS/WZDx/MDS

    form = {"standard": "cds", "organization": "Ciudad Demo", "place": "Medellín", "lat": "6.2442", "lon": "-75.5812",
            "contact_name": "Ana", "email": "ana@example.org", "consent": "true", "country": "co", "language": "es"}
    assert client.post("/v1/implementations/submissions", data=form).status_code == 422  # no evidence
    r = client.post("/v1/implementations/submissions", data=form,
                    files={"evidence_file": ("acta.pdf", b"%PDF-1.4 demo", "application/pdf")})
    assert r.status_code == 201, r.text
    rid = r.json()["id"]

    def cds_count():
        return client.get("/v1/implementations", params={"standard": "cds"}).json()["metadata"]["count"]

    before = cds_count()  # pending submissions are not public
    auth = {"authorization": "Bearer secret"}
    assert client.get("/v1/implementations/submissions").status_code == 401
    pending = client.get("/v1/implementations/submissions", headers=auth).json()["data"]
    assert pending[0]["id"] == rid and pending[0]["has_file"]
    assert client.get(f"/v1/implementations/submissions/{rid}/evidence", headers=auth).content.startswith(b"%PDF")
    assert client.post(f"/v1/implementations/submissions/{rid}/review", headers=auth,
                       json={"decision": "approve", "note": "ok"}).status_code == 200
    assert cds_count() == before + 1


def test_metrics_collect_and_report(monkeypatch):
    monkeypatch.setenv("ADMIN_TOKEN", "t0ken")
    from app import implementations, metrics, sponsors
    sponsors.init_db(); implementations.init_db(); metrics.init_db()
    ua = {"user-agent": "Mozilla/5.0 (Macintosh) AppleWebKit Chrome/140 Safari/537"}
    for path in ("/es/map", "/es/map", "/en"):
        r = client.post("/v1/collect", content=json.dumps({"type": "pageview", "site": "www", "path": path, "lang": path[1:3],
                                                         "referrer": "https://news.ycombinator.com/item"}), headers=ua)
        assert r.status_code == 204
    client.post("/v1/collect", content=json.dumps({"type": "event", "name": "click", "props": {"label": "Map", "href": "/es/map"}}), headers=ua)
    client.post("/v1/collect", content=json.dumps({"type": "pageview", "path": "/x"}), headers={"user-agent": "Googlebot/2.1"})
    ex = load("report.traffic.json")
    client.post("/v1/validate/rds/0.1/report", json=ex)
    client.post("/v1/validate/rds/0.1/report", json={"nope": 1})
    import time; time.sleep(0.3)  # api records are written off the request path
    assert client.get("/v1/metrics").status_code == 401
    m = client.get("/v1/metrics?days=7", headers={"authorization": "Bearer t0ken"}).json()
    assert m["totals"]["pageviews"] >= 3 and m["totals"]["visitors"] >= 1
    assert m["totals"]["validations"] >= 2 and m["totals"]["valid"] >= 1
    assert any(r["key"] == "news.ycombinator.com" for r in m["breakdowns"]["referrers"])
    assert any("Map" in r["key"] for r in m["breakdowns"]["clicks"])
    assert len(m["series"]) == 7
    assert all(r["key"] != "/x" for r in m["breakdowns"]["pages"])  # bots ignored


def test_sponsor_review(tmp_path, monkeypatch):
    from app import sponsors
    monkeypatch.setattr(sponsors, "SQLITE_PATH", tmp_path / "s.sqlite3")
    monkeypatch.setenv("ADMIN_TOKEN", "secret")
    sponsors.init_db()
    r = client.post("/v1/sponsor-applications", json={"organization": "Org Demo", "contact_name": "Ana", "email": "ana@example.org",
                                                    "sponsorship_type": "data", "consent": True})
    assert r.status_code == 201, r.text
    rid = r.json()["id"]
    auth = {"authorization": "Bearer secret"}
    assert client.post(f"/v1/sponsor-applications/{rid}/review", json={"status": "approved"}).status_code == 401
    assert client.post(f"/v1/sponsor-applications/{rid}/review", headers=auth, json={"status": "maybe"}).status_code == 422
    assert client.post(f"/v1/sponsor-applications/{rid}/review", headers=auth,
                       json={"status": "approved", "sponsorship_type": "implementation"}).status_code == 200
    row = client.get("/v1/sponsor-applications", headers=auth).json()["data"][0]
    assert row["status"] == "approved" and row["sponsorship_type"] == "implementation"
    assert client.post("/v1/sponsor-applications/nope/review", headers=auth, json={"status": "approved"}).status_code == 404
