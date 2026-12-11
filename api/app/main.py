from __future__ import annotations

import json
import os
import asyncio
import secrets
import time
from typing import Any

from fastapi import Body, FastAPI, File, Form, Header, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from . import convert, implementations, metrics, sponsors
from .gtfs import validate_gtfs
from .registry import STANDARDS, get_version
from .store import list_doc_types
from .validate import validate_document

app = FastAPI(
    title="dataschema.co API",
    version="1.0.0",
    description=(
        "Validators for open city and mobility data standards, **multi-version**: validate against any published "
        "version, not only the latest. Official schemas are vendored from each standard's repository at a pinned "
        "commit (see `GET /v1/standards`).\n\n"
        "Also: converters Open311 GeoReport v2 ↔ RDS and RDS ↔ CDS 1.1, and sponsor applications for RDS.\n\n"
        "Standards are the work of their stewards (Open Mobility Foundation, MobilityData, U.S. DOT, Open311 "
        "community); dataschema.co is an independent directory and validator, not affiliated with them."
    ),
    license_info={"name": "Apache-2.0", "url": "https://www.apache.org/licenses/LICENSE-2.0"},
)

origins = os.environ.get("CORS_ORIGINS", "https://dataschema.co,https://*.dataschema.co,http://localhost:3000")
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"^https://([a-z0-9-]+\.)?dataschema\.co$|^http://([a-z0-9-]+\.)?localhost(:\d+)?$",
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)

MAX_JSON_BYTES = 20 * 1024 * 1024


@app.middleware("http")
async def _record_usage(request: Request, call_next):
    t0 = time.perf_counter()
    response = await call_next(request)
    path = request.url.path
    if path.startswith("/v1/") and request.method != "OPTIONS" and not path.startswith(("/v1/collect", "/v1/metrics")):
        origin = request.headers.get("origin") or request.headers.get("referer") or ""
        client = "web" if ("dataschema.co" in origin or "localhost" in origin) else "external"
        args = (request.method, path, response.status_code, int((time.perf_counter() - t0) * 1000),
                getattr(request.state, "valid", None), _client_ip(request), request.headers.get("user-agent", ""), client)

        def _write():
            try:
                metrics.record_api(*args)
            except Exception:  # metrics must never break the API
                pass
        asyncio.get_running_loop().run_in_executor(None, _write)
    return response


@app.on_event("startup")
def _startup() -> None:
    sponsors.init_db()
    implementations.init_db()
    metrics.init_db()


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse("/docs")


@app.get("/robots.txt", include_in_schema=False)
def robots():
    return Response("User-agent: *\nAllow: /docs\nAllow: /openapi.json\nAllow: /llms.txt\nDisallow: /v1/\n"
                    "# Human docs: https://dataschema.co · LLM summary: https://api.dataschema.co/llms.txt\n",
                    media_type="text/plain")


@app.get("/llms.txt", include_in_schema=False)
def llms():
    return Response(
        "# api.dataschema.co\n\n> Free, keyless, multi-version validation API for open city and mobility data standards "
        "(MDS, CDS, GBFS, GTFS, WZDx, Open311 GeoReport v2, RDS), by Jerónimo. Validates against any published version, "
        "not just the latest.\n\n"
        "- [OpenAPI 3.1](https://api.dataschema.co/openapi.json) · [interactive docs](https://api.dataschema.co/docs)\n"
        "- `GET /v1/standards`: standards and versions · `GET /v1/standards/{standard}/{version}/types`: document types\n"
        "- `POST /v1/validate/{standard}/{version}/{doc_type}` (JSON body) → `{valid, errors[]}`\n"
        "- `POST /v1/validate/gtfs/schedule` (multipart zip)\n"
        "- `POST /v1/convert/{open311-to-rds|rds-to-open311|rds-to-cds-event|cds-event-to-rds-status}`\n"
        "- `GET /v1/implementations[?standard=]`: GeoJSON of known implementations\n\n"
        "## Optional\n\n- [dataschema.co llms.txt](https://dataschema.co/llms.txt)\n- [RDS specification](https://rds.dataschema.co/llms-full.txt)\n",
        media_type="text/plain")


@app.get("/healthz", include_in_schema=False)
def healthz():
    return {"ok": True}


# ----------------------------------------------------------------- catalogue

def _std_summary(std) -> dict:
    return {
        "id": std.id, "name": std.name, "steward": std.steward, "license": std.license,
        "license_url": std.license_url, "homepage": std.homepage, "repo": std.repo or None,
        "owned_by_dataschema": std.owned, "legacy_note": std.legacy_note,
        "versions": [
            {
                "version": v.version, "status": v.status, "released": v.released, "notes": v.notes,
                "schema_source": ({"repo": f"https://github.com/{v.source.repo}", "ref": v.source.ref, "label": v.source.label}
                                  if v.source else None),
            }
            for v in std.versions
        ],
    }


@app.get("/v1/standards", tags=["Catalogue"], summary="All standards and their supported versions")
def standards():
    return {"data": [_std_summary(s) for s in STANDARDS.values()]}


@app.get("/v1/standards/{standard}", tags=["Catalogue"])
def standard(standard: str):
    if standard not in STANDARDS:
        raise HTTPException(404, f"Unknown standard '{standard}'")
    return {"data": _std_summary(STANDARDS[standard])}


@app.get("/v1/standards/{standard}/{version}/types", tags=["Catalogue"],
         summary="Document types that can be validated for a version")
def doc_types(standard: str, version: str):
    std, ver = _resolve(standard, version)
    if ver.kind == "gtfs-zip":
        return {"data": [{"doc_type": "feed", "input": "multipart zip upload"}]}
    return {"data": [{"doc_type": t, "schema_file": p.name} for t, p in list_doc_types(std, ver).items()]}


def _resolve(standard: str, version: str):
    try:
        return get_version(standard, version)
    except KeyError as e:
        raise HTTPException(404, str(e)) from e


# ----------------------------------------------------------------- validation

async def _read_json(request: Request) -> Any:
    raw = await request.body()
    if len(raw) > MAX_JSON_BYTES:
        raise HTTPException(413, "Payload larger than 20 MB")
    try:
        return json.loads(raw)
    except json.JSONDecodeError as e:
        raise HTTPException(400, f"Body is not valid JSON: {e}") from e


@app.post(
    "/v1/validate/{standard}/{version}/{doc_type:path}",
    tags=["Validation"],
    summary="Validate a JSON document against a specific standard version",
    description=(
        "Body: the JSON document. `doc_type` comes from `GET /v1/standards/{standard}/{version}/types` "
        "(e.g. `mds/1.2.0/provider/trips`, `mds/2.0/trip`, `cds/1.1/curb_event`, `gbfs/2.3/station_status`, "
        "`wzdx/4.2/WorkZoneFeed`, `rds/0.3/report`, `open311/georeport-v2/service-requests`).\n\n"
        "For OpenAPI-model standards (MDS 2.x, CDS), a list or an envelope with a list (`data`, or the plural of the "
        "type such as `trips`) is unwrapped and each item validated; disable with `unwrap=false`."
    ),
    openapi_extra={"requestBody": {"required": True, "content": {"application/json": {"schema": {}}}}},
)
async def validate(standard: str, version: str, doc_type: str, request: Request,
                   unwrap: bool = Query(True, description="Unwrap lists/envelopes for model-based standards")):
    std, ver = _resolve(standard, version)
    if ver.kind == "gtfs-zip":
        raise HTTPException(400, "Use POST /v1/validate/gtfs/schedule with a zip upload")
    doc = await _read_json(request)
    try:
        result = validate_document(std, ver, doc_type, doc, unwrap=unwrap)
        request.state.valid = bool(result.get("valid"))
        return result
    except KeyError as e:
        raise HTTPException(404, str(e)) from e


@app.post("/v1/validate/gtfs/schedule", tags=["Validation"], summary="Validate a GTFS Schedule zip (structural checks)")
async def validate_gtfs_feed(request: Request, file: UploadFile = File(..., description="GTFS zip, max 100 MB")):
    data = await file.read(100 * 1024 * 1024 + 1)
    result = validate_gtfs(data)
    request.state.valid = bool(result.get("valid"))
    return result


# ----------------------------------------------------------------- conversion

@app.post("/v1/convert/open311-to-rds", tags=["Conversion"], summary="Open311 GeoReport v2 service request → RDS Report")
def open311_to_rds(
    service_request: dict = Body(..., description="POST parameters or a GET service request object"),
    jurisdiction_id: str = Body(..., examples=["co.bogota"]),
    client_id: str = Body(..., examples=["multando"]),
    client_name: str | None = Body(None),
    category_map: dict[str, str] | None = Body(None, description="Open311 service_code → RDS category code"),
):
    return convert.open311_to_rds(service_request, jurisdiction_id, client_id, category_map, client_name)


@app.post("/v1/convert/rds-to-open311", tags=["Conversion"], summary="RDS Report → Open311 GeoReport v2")
def rds_to_open311(
    report: dict = Body(...),
    category_map: dict[str, str] | None = Body(None, description="RDS category code → Open311 service_code"),
):
    return convert.rds_to_open311(report, category_map)


@app.post("/v1/convert/rds-to-cds-event", tags=["Conversion"], summary="RDS Report → CDS 1.1 Curb Event (vehicle_violation_start)")
def rds_to_cds(
    report: dict = Body(...),
    receiver_base_url: str | None = Body(None, description="Base URL of the RDS receiver, used in external_references"),
    include_plate: bool = Body(False, description="Include the plate: only for authorised enforcement systems"),
):
    return convert.rds_to_cds_event(report, receiver_base_url, include_plate)


@app.post("/v1/convert/cds-event-to-rds-status", tags=["Conversion"], summary="CDS 1.1 Curb Event → RDS Status Event")
def cds_to_rds(event: dict = Body(..., embed=False), report_id: str = Query(..., description="RDS report id")):
    return convert.cds_event_to_rds_status(event, report_id)


# ----------------------------------------------------------------- sponsors

@app.post("/v1/sponsor-applications", tags=["Sponsors"], status_code=201,
          summary="Apply to sponsor a standard stewarded at dataschema.co (RDS)")
def apply_sponsor(application: sponsors.SponsorApplication, request: Request):
    if application.website_url_confirm:
        return {"ok": True}  # honeypot: pretend success
    if not application.consent:
        raise HTTPException(422, "Consent is required")
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0].strip()
    if sponsors.rate_limited(ip):
        raise HTTPException(429, "Too many applications from this address; try again later")
    rid = sponsors.save(application, {"user_agent": request.headers.get("user-agent", "")[:300]})
    return {"ok": True, "id": rid}


def _require_admin(authorization: str) -> None:
    token = os.environ.get("ADMIN_TOKEN")
    if not token or not secrets.compare_digest(authorization.removeprefix("Bearer "), token):
        raise HTTPException(401, "Unauthorized")


def _client_ip(request: Request) -> str:
    return request.headers.get("x-forwarded-for", request.client.host if request.client else "?").split(",")[0].strip()


@app.get("/v1/sponsor-applications", tags=["Sponsors"], summary="List applications (admin token required)")
def list_sponsors(authorization: str = Header("")):
    _require_admin(authorization)
    return {"data": sponsors.list_all()}


@app.post("/v1/sponsor-applications/{rid}/review", tags=["Sponsors"], summary="Approve or reject an application (admin)")
def review_sponsor(rid: str, authorization: str = Header(""),
                   status: str = Body(..., pattern=r"^(new|approved|rejected)$"),
                   sponsorship_type: str | None = Body(None, pattern=r"^(financial|engineering|implementation|data|communications|other)$")):
    _require_admin(authorization)
    if not sponsors.review(rid, status, sponsorship_type):
        raise HTTPException(404, "Application not found")
    return {"ok": True, "status": status}


# ----------------------------------------------------------------- implementations map

@app.get("/v1/implementations", tags=["Implementations"],
         summary="Where each standard is implemented (GeoJSON)",
         description="Seeded from official sources (Mobility Database, U.S. DOT WZDx registry, OMF agencies.csv, RDS "
                     "maintainers) plus community submissions approved by maintainers. Each feature carries its source.")
def list_implementations(response: Response, standard: str | None = Query(None)):
    if standard and standard not in STANDARDS:
        raise HTTPException(404, f"Unknown standard '{standard}'")
    response.headers["Cache-Control"] = "public, max-age=300"
    return implementations.feature_collection(standard)


@app.post("/v1/implementations/submissions", tags=["Implementations"], status_code=201,
          summary="Report a place where a standard is implemented (with evidence; published after review)")
async def submit_implementation(
    request: Request,
    standard: str = Form(...),
    organization: str = Form(..., min_length=2, max_length=200),
    place: str = Form(..., min_length=2, max_length=200),
    lat: float = Form(..., ge=-90, le=90),
    lon: float = Form(..., ge=-180, le=180),
    contact_name: str = Form(..., min_length=2, max_length=200),
    email: str = Form(..., max_length=254),
    consent: bool = Form(...),
    evidence_urls: str = Form("", description="One URL per line: official page, open data portal, feed, contract, news…"),
    versions: str | None = Form(None, max_length=100),
    role: str | None = Form(None, max_length=100, description="e.g. city agency, operator, app"),
    country: str | None = Form(None, max_length=2),
    url: str | None = Form(None, max_length=500),
    description: str | None = Form(None, max_length=4000),
    language: str | None = Form(None, pattern=r"^(en|es)$"),
    website_url_confirm: str | None = Form(None),
    evidence_file: UploadFile | None = File(None, description="Optional: image or PDF, max 5 MB"),
):
    if website_url_confirm:
        return {"ok": True}  # honeypot
    if standard not in STANDARDS:
        raise HTTPException(422, f"Unknown standard '{standard}'")
    if not consent:
        raise HTTPException(422, "Consent is required")
    if "@" not in email or "." not in email.split("@")[-1]:
        raise HTTPException(422, "Invalid email")
    urls = [u.strip() for u in evidence_urls.splitlines() if u.strip()][:10]
    if any(not u.startswith(("https://", "http://")) or len(u) > 1000 for u in urls):
        raise HTTPException(422, "Evidence URLs must start with http:// or https://")
    for u in (url,):
        if u and not u.startswith(("https://", "http://")):
            raise HTTPException(422, "url must start with http:// or https://")
    file = None
    if evidence_file and evidence_file.filename:
        data = await evidence_file.read(implementations.MAX_FILE + 1)
        if len(data) > implementations.MAX_FILE:
            raise HTTPException(413, "Evidence file larger than 5 MB")
        mime = evidence_file.content_type or ""
        if mime not in implementations.ALLOWED_MIME:
            raise HTTPException(422, "Evidence file must be JPEG, PNG, WebP or PDF")
        file = (data, evidence_file.filename[:200], mime)
    if not urls and not file:
        raise HTTPException(422, "Evidence is required: at least one URL or a file")
    if sponsors.rate_limited("impl:" + _client_ip(request), max_per_hour=10):
        raise HTTPException(429, "Too many submissions from this address; try again later")
    rid = implementations.save_submission({
        "standard": standard, "versions": versions, "organization": organization.strip(), "role": role,
        "place": place.strip(), "country": (country or "").upper() or None, "lat": lat, "lon": lon, "url": url,
        "description": description, "evidence_urls": urls, "contact_name": contact_name.strip(), "email": email.strip(),
        "language": language,
    }, file, {"user_agent": request.headers.get("user-agent", "")[:300]})
    return {"ok": True, "id": rid, "status": "new"}


@app.get("/v1/implementations/submissions", tags=["Implementations"], summary="Submissions to review (admin)")
def list_impl_submissions(authorization: str = Header(""), status: str | None = Query("new", pattern=r"^(new|approved|rejected)$")):
    _require_admin(authorization)
    return {"data": implementations.list_submissions(status)}


@app.get("/v1/implementations/submissions/{rid}/evidence", tags=["Implementations"], summary="Download evidence file (admin)")
def impl_evidence(rid: str, authorization: str = Header("")):
    _require_admin(authorization)
    f = implementations.get_file(rid)
    if not f:
        raise HTTPException(404, "No file")
    data, name, mime = f
    safe = "".join(c for c in name if c.isalnum() or c in "._-") or "evidence"
    return Response(data, media_type=mime, headers={"Content-Disposition": f'attachment; filename="{safe}"'})


@app.post("/v1/implementations/submissions/{rid}/review", tags=["Implementations"], summary="Approve or reject (admin)")
def impl_review(rid: str, authorization: str = Header(""),
                decision: str = Body(..., pattern=r"^(approve|reject)$"), note: str | None = Body(None)):
    _require_admin(authorization)
    if not implementations.review(rid, decision, note):
        raise HTTPException(404, "Submission not found")
    return {"ok": True, "status": "approved" if decision == "approve" else "rejected"}


# ----------------------------------------------------------------- metrics (first-party, cookieless)

@app.post("/v1/collect", include_in_schema=False, status_code=204)
async def collect(request: Request):
    raw = await request.body()
    if len(raw) > 4096:
        return Response(status_code=204)
    try:
        payload = json.loads(raw)
    except ValueError:
        return Response(status_code=204)
    if isinstance(payload, dict):
        ip, ua = _client_ip(request), request.headers.get("user-agent", "")
        try:
            await asyncio.get_running_loop().run_in_executor(None, metrics.record_web, payload, ip, ua)
        except Exception:
            pass
    return Response(status_code=204)


@app.get("/v1/metrics", tags=["Metrics"], summary="Site and API metrics (admin token required)")
def get_metrics(days: int = Query(30, ge=1, le=365), authorization: str = Header("")):
    _require_admin(authorization)
    return metrics.report(days)
