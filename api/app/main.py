from __future__ import annotations

import json
import os
import secrets
from typing import Any

from fastapi import Body, FastAPI, File, Header, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from . import convert, sponsors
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


@app.on_event("startup")
def _startup() -> None:
    sponsors.init_db()


@app.get("/", include_in_schema=False)
def root():
    return RedirectResponse("/docs")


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
        "`wzdx/4.2/WorkZoneFeed`, `rds/0.1/report`, `open311/georeport-v2/service-requests`).\n\n"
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
        return validate_document(std, ver, doc_type, doc, unwrap=unwrap)
    except KeyError as e:
        raise HTTPException(404, str(e)) from e


@app.post("/v1/validate/gtfs/schedule", tags=["Validation"], summary="Validate a GTFS Schedule zip (structural checks)")
async def validate_gtfs_feed(file: UploadFile = File(..., description="GTFS zip, max 100 MB")):
    data = await file.read(100 * 1024 * 1024 + 1)
    return validate_gtfs(data)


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


@app.get("/v1/sponsor-applications", tags=["Sponsors"], summary="List applications (admin token required)")
def list_sponsors(authorization: str = Header("")):
    token = os.environ.get("ADMIN_TOKEN")
    if not token or not secrets.compare_digest(authorization.removeprefix("Bearer "), token):
        raise HTTPException(401, "Unauthorized")
    return {"data": sponsors.list_all()}
