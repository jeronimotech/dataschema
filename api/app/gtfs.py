"""Structural validator for GTFS Schedule feeds (zip).

Checks required files, required columns, primary-key uniqueness, basic types, and the
main foreign keys. It is intentionally lightweight; for full conformance use the
canonical MobilityData GTFS Validator (https://gtfs-validator.mobilitydata.org).
"""

from __future__ import annotations

import csv
import io
import re
import zipfile
from collections import defaultdict

MAX_ZIP_BYTES = 100 * 1024 * 1024
MAX_UNCOMPRESSED = 600 * 1024 * 1024
MAX_ISSUES = 300

# file -> (required columns, primary key columns)
SPEC: dict[str, tuple[tuple[str, ...], tuple[str, ...]]] = {
    "agency.txt": (("agency_name", "agency_url", "agency_timezone"), ("agency_id",)),
    "stops.txt": (("stop_id",), ("stop_id",)),
    "routes.txt": (("route_id", "route_type"), ("route_id",)),
    "trips.txt": (("route_id", "service_id", "trip_id"), ("trip_id",)),
    "stop_times.txt": (("trip_id", "stop_sequence"), ("trip_id", "stop_sequence")),
    "calendar.txt": (("service_id", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "start_date", "end_date"), ("service_id",)),
    "calendar_dates.txt": (("service_id", "date", "exception_type"), ("service_id", "date")),
    "shapes.txt": (("shape_id", "shape_pt_lat", "shape_pt_lon", "shape_pt_sequence"), ("shape_id", "shape_pt_sequence")),
    "frequencies.txt": (("trip_id", "start_time", "end_time", "headway_secs"), ("trip_id", "start_time")),
    "feed_info.txt": (("feed_publisher_name", "feed_publisher_url", "feed_lang"), ()),
}
REQUIRED_FILES = ("agency.txt", "routes.txt", "trips.txt", "stop_times.txt")
DATE = re.compile(r"^\d{8}$")
TIME = re.compile(r"^\d{1,3}:\d{2}:\d{2}$")
ROUTE_TYPES = {str(i) for i in range(8)} | {"11", "12"} | {str(i) for i in range(100, 1800)}


def validate_gtfs(data: bytes) -> dict:
    issues: list[dict] = []

    def add(severity, file, message, row=None, field=None):
        if len(issues) < MAX_ISSUES:
            issues.append({"severity": severity, "file": file, "row": row, "field": field, "message": message})

    if len(data) > MAX_ZIP_BYTES:
        return _result([{"severity": "error", "file": None, "row": None, "field": None, "message": "Zip larger than 100 MB"}], {})
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
    except zipfile.BadZipFile:
        return _result([{"severity": "error", "file": None, "row": None, "field": None, "message": "Not a valid zip file"}], {})
    if sum(i.file_size for i in zf.infolist()) > MAX_UNCOMPRESSED:
        return _result([{"severity": "error", "file": None, "row": None, "field": None, "message": "Uncompressed feed larger than 600 MB"}], {})

    names = {n.split("/")[-1]: n for n in zf.namelist() if n.endswith(".txt")}
    if any("/" in n for n in names.values()):
        add("warning", None, "Files are inside a folder; GTFS files must be at the root of the zip")

    for f in REQUIRED_FILES:
        if f not in names:
            add("error", f, "Required file missing")
    if "stops.txt" not in names and "locations.geojson" not in {n.split('/')[-1] for n in zf.namelist()}:
        add("error", "stops.txt", "stops.txt is required unless locations.geojson is provided")
    if "calendar.txt" not in names and "calendar_dates.txt" not in names:
        add("error", "calendar.txt", "Either calendar.txt or calendar_dates.txt is required")

    keys: dict[str, set] = defaultdict(set)
    counts: dict[str, int] = {}
    refs: dict[str, list[tuple[int, str]]] = defaultdict(list)

    for fname, (req_cols, pk) in SPEC.items():
        if fname not in names:
            continue
        raw = zf.read(names[fname])
        text = raw.decode("utf-8-sig", errors="replace")
        reader = csv.DictReader(io.StringIO(text))
        cols = [c.strip() for c in (reader.fieldnames or [])]
        reader.fieldnames = cols
        for c in req_cols:
            if c not in cols:
                add("error", fname, f"Required column '{c}' missing")
        seen = set()
        n = 0
        for i, row in enumerate(reader, start=2):
            n += 1
            row = {k: (v or "").strip() for k, v in row.items() if k}
            for c in req_cols:
                if c in cols and not row.get(c):
                    add("error", fname, "Required value is empty", i, c)
            if pk and all(c in cols for c in pk):
                k = tuple(row.get(c, "") for c in pk)
                if k in seen:
                    add("error", fname, f"Duplicate primary key {k}", i)
                seen.add(k)
            _check_row(fname, row, i, add)
            if fname == "stops.txt":
                keys["stop_id"].add(row.get("stop_id"))
            elif fname == "routes.txt":
                keys["route_id"].add(row.get("route_id"))
                refs["agency_id"].append((i, row.get("agency_id", "")))
            elif fname == "trips.txt":
                keys["trip_id"].add(row.get("trip_id"))
                refs["route_id"].append((i, row.get("route_id", "")))
                refs["service_id"].append((i, row.get("service_id", "")))
                if row.get("shape_id"):
                    refs["shape_id"].append((i, row["shape_id"]))
            elif fname == "stop_times.txt":
                refs["st_trip_id"].append((i, row.get("trip_id", "")))
                if row.get("stop_id"):
                    refs["st_stop_id"].append((i, row["stop_id"]))
            elif fname in ("calendar.txt", "calendar_dates.txt"):
                keys["service_id"].add(row.get("service_id"))
            elif fname == "shapes.txt":
                keys["shape_id"].add(row.get("shape_id"))
            elif fname == "agency.txt":
                keys["agency_id"].add(row.get("agency_id", ""))
        counts[fname] = n
        if n == 0:
            add("error", fname, "File has no records")

    def fk(ref_key, target_key, file, field):
        if not keys.get(target_key):
            return
        for row, val in refs.get(ref_key, []):
            if val and val not in keys[target_key]:
                add("error", file, f"'{val}' not found in {target_key}", row, field)

    fk("route_id", "route_id", "trips.txt", "route_id")
    fk("service_id", "service_id", "trips.txt", "service_id")
    fk("shape_id", "shape_id", "trips.txt", "shape_id")
    fk("st_trip_id", "trip_id", "stop_times.txt", "trip_id")
    fk("st_stop_id", "stop_id", "stop_times.txt", "stop_id")
    if counts.get("agency.txt", 0) > 1:
        for row, val in refs.get("agency_id", []):
            if not val:
                add("error", "routes.txt", "agency_id is required when agency.txt has more than one agency", row, "agency_id")

    return _result(issues, counts)


def _check_row(fname, row, i, add):
    if fname == "stops.txt":
        for c, lo, hi in (("stop_lat", -90, 90), ("stop_lon", -180, 180)):
            v = row.get(c)
            if v:
                try:
                    if not lo <= float(v) <= hi:
                        add("error", fname, f"{c} out of range", i, c)
                except ValueError:
                    add("error", fname, f"{c} is not a number", i, c)
        if row.get("location_type", "0") in ("", "0", "1", "2") and not (row.get("stop_lat") and row.get("stop_lon")):
            add("error", fname, "stop_lat/stop_lon required for location_type 0, 1, 2", i)
    elif fname == "routes.txt":
        if row.get("route_type") and row["route_type"] not in ROUTE_TYPES:
            add("error", fname, f"Invalid route_type '{row['route_type']}'", i, "route_type")
        if not row.get("route_short_name") and not row.get("route_long_name"):
            add("error", fname, "route_short_name or route_long_name is required", i)
    elif fname == "stop_times.txt":
        for c in ("arrival_time", "departure_time"):
            if row.get(c) and not TIME.match(row[c]):
                add("error", fname, f"{c} must be HH:MM:SS", i, c)
    elif fname in ("calendar.txt", "calendar_dates.txt"):
        for c in ("start_date", "end_date", "date"):
            if row.get(c) and not DATE.match(row[c]):
                add("error", fname, f"{c} must be YYYYMMDD", i, c)


def _result(issues, counts):
    errors = sum(1 for x in issues if x["severity"] == "error")
    return {
        "valid": errors == 0,
        "standard": "gtfs",
        "version": "schedule",
        "doc_type": "feed",
        "error_count": errors,
        "warning_count": len(issues) - errors,
        "issues": issues,
        "truncated": len(issues) >= MAX_ISSUES,
        "record_counts": counts,
        "note": "Structural checks only. For full conformance use the MobilityData GTFS Validator: https://gtfs-validator.mobilitydata.org",
    }
