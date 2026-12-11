"""Catalogue of standards, versions and where their official schemas come from.

Every external version is pinned to a commit SHA so validation is reproducible.
`scripts/vendor.py` downloads these into `vendor/<standard>/<version>/` at build time.

Version status:
  current     latest published version
  supported   published and still in use / within its support window
  legacy      superseded but still found in production deployments
  rc          release candidate
  unreleased  development branch, not a published release
"""

from __future__ import annotations

from dataclasses import dataclass, field

OMF = "Open Mobility Foundation"


@dataclass(frozen=True)
class Source:
    repo: str  # GitHub owner/name
    ref: str  # commit SHA
    include: tuple[str, ...]  # directories inside the repo to vendor
    label: str  # human-readable ref (tag / branch)


@dataclass(frozen=True)
class Version:
    version: str
    status: str
    kind: str  # jsonschema-files | openapi-models | builtin | gtfs-zip
    source: Source | None = None
    released: str | None = None
    notes: str | None = None


@dataclass(frozen=True)
class Standard:
    id: str
    name: str
    steward: str
    license: str
    license_url: str
    homepage: str
    repo: str
    versions: tuple[Version, ...] = field(default_factory=tuple)
    owned: bool = False  # True for standards stewarded at dataschema.co
    legacy_note: str | None = None


MDS_JSON = "openmobilityfoundation/mobility-data-specification"
MDS_OAS = "openmobilityfoundation/mds-openapi"
CDS_OAS = "openmobilityfoundation/cds-openapi"
GBFS = "MobilityData/gbfs-json-schema"
GBFS_SHA = "c951bf709d2f5bc6d001033199e1af4670884253"
WZDX = "usdot-jpo-ode/wzdx"
WZDX_SHA = "42b98fcdd837e897ae3e208780c45ce61f7fc12a"  # tag v4.2, contains schemas 2.0 … 4.2


def _gbfs(v: str, status: str) -> Version:
    return Version(v, status, "jsonschema-files", Source(GBFS, GBFS_SHA, (f"v{v}",), f"master@{GBFS_SHA[:7]}"))


def _wzdx(v: str, status: str) -> Version:
    return Version(v, status, "jsonschema-files", Source(WZDX, WZDX_SHA, (f"schemas/{v}",), f"v4.2@{WZDX_SHA[:7]}"))


STANDARDS: dict[str, Standard] = {
    s.id: s
    for s in [
        Standard(
            id="rds",
            name="Report Data Specification",
            steward="Jerónimo · dataschema.co",
            license="CC BY 4.0 (spec) · Apache-2.0 (schemas)",
            license_url="https://creativecommons.org/licenses/by/4.0/",
            homepage="https://rds.dataschema.co",
            repo="",
            owned=True,
            versions=(
                Version("0.3", "current", "builtin", released="2026-12-11", notes="Release (no longer a draft). Eight traffic codes proposed by Multando"),
                Version("0.2", "supported", "builtin", released="2026-12-09", notes="Draft. Adds taxonomy, reason and outcome codes from the Bogotá implementation"),
                Version("0.1", "supported", "builtin", released="2026-12-07", notes="Draft"),
            ),
        ),
        Standard(
            id="mds",
            name="Mobility Data Specification",
            steward=OMF,
            license="CC BY 4.0",
            license_url="https://github.com/openmobilityfoundation/mobility-data-specification/blob/main/LICENSE",
            homepage="https://www.openmobilityfoundation.org/about-mds/",
            repo=f"https://github.com/{MDS_JSON}",
            versions=(
                Version("2.x-main", "unreleased", "openapi-models",
                        Source(MDS_OAS, "d90669ab85c654078b06961394558f669ea1c031", ("models",), "main"),
                        notes="OMF OpenAPI main branch: 2.0 plus post-release fixes (e.g. trip_type as string)."),
                Version("2.0", "current", "openapi-models",
                        Source(MDS_OAS, "0c07bc3d294237dd41c6273f059efb11b8149c66", ("models",), "v2.0")),
                Version("1.2.0", "legacy", "jsonschema-files",
                        Source(MDS_JSON, "26705816a4dd23d23a41cbd24d99948d2674b6f0", ("provider", "agency", "policy", "geography"), "1.2.0")),
                Version("1.1.0", "legacy", "jsonschema-files",
                        Source(MDS_JSON, "7dca90a65a53491a4f5c06696ecfcb8fcbb1261b", ("provider", "agency", "policy", "geography"), "1.1.0")),
                Version("1.0.0", "legacy", "jsonschema-files",
                        Source(MDS_JSON, "b6d9ea5bafbe658285b15e298c6c12308cf91bb5", ("provider", "agency", "policy", "geography"), "1.0.0")),
            ),
        ),
        Standard(
            id="cds",
            name="Curb Data Specification",
            steward=OMF,
            license="CC BY 4.0",
            license_url="https://github.com/openmobilityfoundation/curb-data-specification/blob/main/LICENCE",
            homepage="https://www.openmobilityfoundation.org/about-cds/",
            repo="https://github.com/openmobilityfoundation/curb-data-specification",
            versions=(
                Version("1.1", "current", "openapi-models",
                        Source(CDS_OAS, "6f8f4a78b32586f84a67d6ac3a10bf2cfec992a3", ("Shared Data Models",), "main"),
                        released="2025-10-27", notes="Adds enforcement, violations and citation events."),
                Version("1.0", "supported", "openapi-models",
                        Source(CDS_OAS, "59f6666ba32223d1987516e0ba015962b33117d1", ("Shared Data Models",), "v1.0")),
            ),
        ),
        Standard(
            id="gbfs",
            name="General Bikeshare Feed Specification",
            steward="MobilityData",
            license="CC BY 3.0 (spec) · Apache-2.0 (JSON schemas)",
            license_url="https://github.com/MobilityData/gbfs/blob/master/LICENSE",
            homepage="https://gbfs.org",
            repo="https://github.com/MobilityData/gbfs",
            versions=(
                _gbfs("3.2-RC", "rc"), _gbfs("3.1", "current"), _gbfs("3.0", "supported"),
                _gbfs("2.3", "supported"), _gbfs("2.2", "legacy"), _gbfs("2.1", "legacy"),
                _gbfs("2.0", "legacy"), _gbfs("1.1", "legacy"), _gbfs("1.0", "legacy"),
            ),
        ),
        Standard(
            id="gtfs",
            name="General Transit Feed Specification (Schedule)",
            steward="MobilityData · GTFS community",
            license="Apache-2.0",
            license_url="https://github.com/google/transit/blob/master/LICENSE",
            homepage="https://gtfs.org",
            repo="https://github.com/google/transit",
            versions=(Version("schedule", "current", "gtfs-zip",
                              notes="GTFS Schedule is a living spec without numbered releases. Structural checks only; use the MobilityData GTFS Validator for full conformance."),),
        ),
        Standard(
            id="wzdx",
            name="Work Zone Data Exchange",
            steward="U.S. DOT · WZDx community",
            license="CC0 1.0",
            license_url="https://github.com/usdot-jpo-ode/wzdx/blob/main/LICENSE",
            homepage="https://github.com/usdot-jpo-ode/wzdx",
            repo=f"https://github.com/{WZDX}",
            versions=(
                _wzdx("4.2", "current"), _wzdx("4.1", "supported"), _wzdx("4.0", "supported"),
                _wzdx("3.1", "legacy"), _wzdx("3.0", "legacy"), _wzdx("2.0", "legacy"),
            ),
        ),
        Standard(
            id="open311",
            name="Open311 GeoReport v2",
            steward="Open311 community",
            license="See open311.org",
            license_url="https://wiki.open311.org/GeoReport_v2",
            homepage="https://wiki.open311.org/GeoReport_v2",
            repo="",
            legacy_note="Legacy. For citizen reports, dataschema.co recommends RDS; this validator exists to help migrations.",
            versions=(Version("georeport-v2", "legacy", "builtin"),),
        ),
    ]
}


def get_version(std_id: str, version: str) -> tuple[Standard, Version]:
    std = STANDARDS.get(std_id)
    if not std:
        raise KeyError(f"Unknown standard '{std_id}'")
    for v in std.versions:
        if v.version == version:
            return std, v
    raise KeyError(f"Unknown version '{version}' for {std_id}. Available: {[v.version for v in std.versions]}")
