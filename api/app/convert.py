"""Converters between RDS and Open311 GeoReport v2 / CDS 1.1 Curb Events.

Every converter returns {"result": ..., "warnings": [...], "validation": {...}} and validates
its output against the target schema, so callers know whether the result is usable as-is.
No URL in the input is ever fetched.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Any

from .registry import get_version
from .validate import validate_document

RDS_VERSION = "0.3"


def _now() -> str:
    return datetime.now(timezone.utc).replace(microsecond=0).isoformat().replace("+00:00", "Z")


def _norm_ts(value: str | None) -> str | None:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.isoformat()


def _check(std: str, ver: str, doc_type: str, doc: Any) -> dict:
    s, v = get_version(std, ver)
    r = validate_document(s, v, doc_type, doc, unwrap=False)
    return {"valid": r["valid"], "errors": r["errors"]}


# ---------------------------------------------------------------- Open311 → RDS

OPEN311_STATUS = {"open": "received", "closed": "closed"}


def open311_to_rds(sr: dict, jurisdiction_id: str, client_id: str, category_map: dict[str, str] | None = None,
                   client_name: str | None = None, default_category: str = "other") -> dict:
    warnings: list[str] = []
    category_map = category_map or {}
    code = sr.get("service_code")
    rds_code = category_map.get(str(code)) if code is not None else None
    if not rds_code:
        warnings.append(f"service_code '{code}' not in category_map; using '{default_category}'. "
                        "Fill the service-code mapping template to fix this.")
        rds_code = default_category

    report: dict[str, Any] = {
        "rds_version": RDS_VERSION,
        "id": str(uuid.uuid4()),
        "jurisdiction_id": jurisdiction_id,
        "category": {"code": rds_code, "taxonomy_version": RDS_VERSION},
        "source": {"client_id": client_id, "channel": "api"},
    }
    if code is not None:
        report["category"]["local_code"] = str(code)
    if client_name:
        report["source"]["client_name"] = client_name

    if sr.get("service_request_id") is not None:
        report["external_ids"] = [{"system": f"open311:{jurisdiction_id}", "id": str(sr["service_request_id"])}]
    elif sr.get("token"):
        report["external_ids"] = [{"system": f"open311-token:{jurisdiction_id}", "id": str(sr["token"])}]

    ts = _norm_ts(sr.get("requested_datetime"))
    if not ts:
        ts = _now()
        warnings.append("No requested_datetime; occurred_at and reported_at set to conversion time.")
    report["occurred_at"] = ts
    report["reported_at"] = ts

    location: dict[str, Any] = {}
    try:
        if sr.get("lat") not in (None, "") and sr.get("long") not in (None, ""):
            location["geometry"] = {"type": "Point", "coordinates": [float(sr["long"]), float(sr["lat"])]}
            location["source"] = "gps"
    except (TypeError, ValueError):
        warnings.append("lat/long are not numbers.")
    address = sr.get("address_string") or sr.get("address")
    if address:
        location["address"] = {"formatted": address}
        if sr.get("zipcode"):
            location["address"]["postal_code"] = str(sr["zipcode"])
    if sr.get("address_id"):
        location["place_ref"] = {"system": f"address:{jurisdiction_id}", "id": str(sr["address_id"])}
    if "geometry" not in location:
        warnings.append("RDS requires coordinates; geocode the address and set location.geometry.")
    report["location"] = location

    if sr.get("description"):
        report["description"] = str(sr["description"])[:5000]

    reporter_id = sr.get("account_id") or sr.get("device_id")
    if reporter_id:
        report["reporter"] = {"id": str(reporter_id), "type": "citizen"}
        warnings.append("reporter.id copied from account_id/device_id: make sure it is a pseudonym (hash it otherwise).")
    if any(sr.get(k) for k in ("email", "phone", "first_name", "last_name")):
        warnings.append("Personal contact fields were NOT converted: RDS only carries reporter.contact with explicit consent (consent_at).")

    ext: dict[str, Any] = {}
    if sr.get("media_url"):
        ext["media_url"] = sr["media_url"]
        warnings.append("media_url kept in extensions.open311: RDS evidence requires a sha256 of the original file. "
                        "Download it, hash it and add an evidence item.")
    if sr.get("attribute"):
        ext["attribute"] = sr["attribute"]
    for k in ("expected_datetime", "service_notice", "agency_responsible", "status_notes"):
        if sr.get(k):
            ext[k] = sr[k]
    if ext:
        report["extensions"] = {"open311": ext}

    if sr.get("status") in OPEN311_STATUS:
        report["status"] = OPEN311_STATUS[sr["status"]]
        if sr["status"] == "closed":
            warnings.append("Open311 'closed' mapped to RDS 'closed'. If you know the result, emit a Status Event "
                            "'resolved' with an outcome, or 'rejected'/'duplicate' with a reason.")
        upd = _norm_ts(sr.get("updated_datetime"))
        if upd:
            report["status_updated_at"] = upd
    if sr.get("agency_responsible"):
        report["assigned_to"] = {"id": str(sr["agency_responsible"]), "name": str(sr["agency_responsible"])}

    return {"result": report, "warnings": warnings, "validation": _check("rds", RDS_VERSION, "report", report)}


# ---------------------------------------------------------------- RDS → Open311

OPEN_STATUSES = {"submitted", "received", "under_review", "accepted", "in_progress"}


def rds_to_open311(report: dict, category_map: dict[str, str] | None = None) -> dict:
    """category_map: RDS code -> Open311 service_code. Falls back to category.local_code."""
    warnings: list[str] = []
    category_map = category_map or {}
    cat = report.get("category") or {}
    service_code = category_map.get(cat.get("code", "")) or cat.get("local_code")
    if not service_code:
        warnings.append(f"No Open311 service_code for '{cat.get('code')}'; using the RDS code.")
        service_code = cat.get("code")

    post: dict[str, Any] = {"service_code": service_code}
    loc = report.get("location") or {}
    geom = loc.get("geometry") or {}
    if geom.get("type") == "Point":
        post["long"], post["lat"] = geom["coordinates"][0], geom["coordinates"][1]
    elif geom.get("coordinates"):
        first = geom["coordinates"][0] if geom["type"] == "LineString" else geom["coordinates"][0][0]
        post["long"], post["lat"] = first[0], first[1]
        warnings.append(f"{geom['type']} reduced to its first point: Open311 only supports points.")
    if (loc.get("address") or {}).get("formatted"):
        post["address_string"] = loc["address"]["formatted"]
    if report.get("description"):
        post["description"] = report["description"][:4000]
    media = [e for e in report.get("evidence", []) if e.get("public_url")]
    if media:
        post["media_url"] = media[0]["public_url"]
        if len(media) > 1:
            warnings.append("Open311 supports one media_url; extra evidence dropped.")
    elif report.get("evidence"):
        warnings.append("No redacted public_url in evidence; media not sent (originals may contain personal data).")
    if (report.get("reporter") or {}).get("id"):
        post["account_id"] = report["reporter"]["id"]
    if report.get("subjects"):
        warnings.append("subjects (e.g. plates) have no Open311 equivalent and were not sent.")

    status = report.get("status")
    request: dict[str, Any] = {
        "service_request_id": report.get("id"),
        "status": "open" if (status in OPEN_STATUSES or not status) else "closed",
        "service_code": service_code,
        "requested_datetime": report.get("reported_at"),
        **{k: post[k] for k in ("lat", "long", "description", "media_url") if k in post},
    }
    if "address_string" in post:
        request["address"] = post["address_string"]
    if report.get("status_updated_at"):
        request["updated_datetime"] = report["status_updated_at"]
    if (report.get("assigned_to") or {}).get("name"):
        request["agency_responsible"] = report["assigned_to"]["name"]

    return {
        "result": {"post_service_request": post, "service_request": request},
        "warnings": warnings,
        "validation": {
            "post_service_request": _check("open311", "georeport-v2", "service-request", post),
            "service_request": _check("open311", "georeport-v2", "service-requests", [request]),
        },
    }


# ---------------------------------------------------------------- RDS ↔ CDS 1.1

CDS_PLACE = {"cds:curb_zone": "curb_zone_id", "cds:curb_space": "curb_space_id",
             "cds:curb_object": "curb_object_id", "cds:curb_area": "curb_area_ids"}


def rds_to_cds_event(report: dict, receiver_base_url: str | None = None, include_plate: bool = False) -> dict:
    warnings: list[str] = []
    if not str((report.get("category") or {}).get("code", "")).startswith("traffic.parking"):
        warnings.append("Only traffic.parking.* reports map naturally to CDS curb violations.")
    event: dict[str, Any] = {
        "event_id": str(uuid.uuid4()),
        "event_type": "vehicle_violation_start",
        "event_time": _ms(report.get("occurred_at")),
        "event_publication_time": _ms(_now()),
        "data_source_type": "other",
        # CDS requires a UUID: derive a stable one from the RDS client id.
        "data_source_device_id": str(uuid.uuid5(uuid.NAMESPACE_URL, "rds:client:" + str((report.get("source") or {}).get("client_id", "unknown")))),
    }
    if (report.get("source") or {}).get("client_name"):
        event["data_source_operator_name"] = report["source"]["client_name"]
    loc = report.get("location") or {}
    if (loc.get("geometry") or {}).get("type") == "Point":
        event["event_location"] = {"type": "Point", "coordinates": loc["geometry"]["coordinates"][:2]}
    ref = loc.get("place_ref") or {}
    field = CDS_PLACE.get(ref.get("system", ""))
    if field == "curb_area_ids":
        event[field] = [ref["id"]]
    elif field:
        event[field] = ref["id"]
    else:
        warnings.append("No location.place_ref with a cds:* system; the event is not linked to a curb zone.")
    vehicles = [s.get("vehicle") or {} for s in report.get("subjects", []) if s.get("type") == "vehicle"]
    if vehicles:
        v = vehicles[0]
        if v.get("color"):
            event["vehicle_color"] = v["color"]
        if include_plate and v.get("plate"):
            event["vehicle_license_plate"] = v["plate"]
            if v.get("plate_region") or v.get("plate_country"):
                event["vehicle_license_plate_jurisdiction"] = v.get("plate_region") or v.get("plate_country")
            if v.get("plate_confidence") is not None:
                event["vehicle_license_plate_confidence"] = max(1, min(100, round(v["plate_confidence"] * 100)))
            warnings.append("Plate included: send this event only to authorised enforcement systems.")
        elif v.get("plate"):
            warnings.append("Plate omitted (sensitive). Pass include_plate=true only for authorised enforcement systems.")
    base = (receiver_base_url or "https://example.invalid/rds").rstrip("/")
    event["external_references"] = [{"reference_url": f"{base}/reports/{report.get('id')}", "name": "RDS",
                                     "public": False, "identifier_name": "id", "ids": [str(report.get("id"))]}]
    return {"result": event, "warnings": warnings, "validation": _check("cds", "1.1", "curb_event", event)}


def _ms(ts: str | None) -> int | None:
    n = _norm_ts(ts)
    return int(datetime.fromisoformat(n).timestamp() * 1000) if n else None


def cds_event_to_rds_status(event: dict, report_id: str) -> dict:
    warnings: list[str] = []
    et = event.get("event_type")
    enf = event.get("enforcement") or {}
    when = event.get("event_time")
    occurred = (datetime.fromtimestamp(when / 1000, tz=timezone.utc).isoformat().replace("+00:00", "Z")
                if isinstance(when, (int, float)) else _now())
    status_event: dict[str, Any] = {
        "rds_version": RDS_VERSION,
        "event_id": str(uuid.uuid4()),
        "report_id": report_id,
        "occurred_at": occurred,
        "actor": {"type": "agency"},
    }
    if event.get("data_source_operator_name"):
        status_event["actor"]["name"] = event["data_source_operator_name"]
    if event.get("data_source_operator_id"):
        status_event["actor"]["id"] = str(event["data_source_operator_id"])

    if et == "citation_issued" or enf.get("citation_id"):
        outcome = {"type": "warning_issued" if enf.get("is_warning") else "citation_issued", "at": occurred,
                   "reference_privacy": "restricted"}
        if enf.get("citation_id"):
            outcome["reference"] = str(enf["citation_id"])
            outcome["reference_system"] = "cds:citation"
        codes = [v.get("violation_code") for v in enf.get("violations", []) if v.get("violation_code")]
        if codes:
            outcome["detail"] = "CDS violation codes: " + ", ".join(codes)
            warnings.append("Add these violation codes to the report's category.legal_references.")
        status_event.update(status="resolved", outcome=outcome)
    elif et == "vehicle_violation_start":
        status_event["status"] = "in_progress"
    elif et == "vehicle_violation_end":
        status_event.update(status="resolved", outcome={"type": "not_verifiable", "at": occurred,
                                                        "detail": "Violation ended without a citation (vehicle left)."})
        warnings.append("vehicle_violation_end without citation mapped to outcome not_verifiable; use no_action_needed if that fits better.")
    else:
        warnings.append(f"CDS event_type '{et}' has no direct RDS status; emitted 'under_review'.")
        status_event["status"] = "under_review"
    return {"result": status_event, "warnings": warnings,
            "validation": _check("rds", RDS_VERSION, "status-event", status_event)}
