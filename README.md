# dataschema.co

Open data standards for cities — a directory, multi-version validators and converters, and the home of [RDS](https://github.com/jeronimotech/rds), the Report Data Specification.

An open project by **Jerónimo**.

| Site | Content |
|---|---|
| `dataschema.co` | Directory of standards |
| `rds.dataschema.co` | RDS — specification, landing, sponsors (stewarded here) |
| `mds.` `cds.` `gtfs.` `gbfs.` `wzdx.dataschema.co` | Directory pages for external standards, with full attribution |
| `validator.dataschema.co` | Validator UI |
| `api.dataschema.co` | Validation & conversion API (FastAPI, OpenAPI docs at `/docs`) |

External standards belong to their stewards (Open Mobility Foundation, MobilityData, U.S. DOT, the Open311 community). dataschema.co is an independent directory and validator and is not affiliated with or endorsed by them.

## Repository layout

```
api/     FastAPI — validators (multi-version), converters, sponsor applications
web/     Next.js 16 — all sites; proxy.ts routes each subdomain to /[site]/[lang]
specs/   specs/rds is the jeronimotech/rds repository (git submodule)
```

## Validators

Every published version of each standard can be validated, not only the latest. Official schemas are downloaded at build time from each standard's repository **pinned to a commit SHA** (`api/app/registry.py`, `api/scripts/vendor.py`).

| Standard | Versions | Source |
|---|---|---|
| RDS | 0.1 | this project |
| MDS | 1.0.0, 1.1.0, 1.2.0, 2.0, 2.x-main | OMF `mobility-data-specification` (1.x JSON Schema), `mds-openapi` (2.x) |
| CDS | 1.0, 1.1 | OMF `cds-openapi` |
| GBFS | 1.0 – 3.1, 3.2-RC | MobilityData `gbfs-json-schema` |
| WZDx | 2.0 – 4.2 | `usdot-jpo-ode/wzdx` |
| GTFS Schedule | — | structural validator (use the MobilityData GTFS Validator for full conformance) |
| Open311 GeoReport v2 | — | schemas written from the spec, to support migrations to RDS |

```bash
GET  /v1/standards
GET  /v1/standards/{standard}/{version}/types
POST /v1/validate/{standard}/{version}/{doc_type}     # JSON body
POST /v1/validate/gtfs/schedule                       # multipart zip
POST /v1/convert/open311-to-rds | rds-to-open311 | rds-to-cds-event | cds-event-to-rds-status
POST /v1/sponsor-applications
```

Adding a version: add it to `api/app/registry.py` with its repo, commit SHA and folders, run `python scripts/vendor.py`, and run the tests.

## Development

```bash
git clone --recurse-submodules https://github.com/jeronimotech/dataschema
# API
cd api && python -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python scripts/vendor.py && .venv/bin/pytest
.venv/bin/uvicorn app.main:app --port 8100
# Web (subdomains work on localhost: http://rds.localhost:3100)
cd web && npm install
NEXT_PUBLIC_API_URL=http://localhost:8100 NEXT_PUBLIC_ROOT_DOMAIN=localhost:3100 npm run dev -- -p 3100
```

## Deployment (Railway)

Two services built from the repository root: `web` (`web/Dockerfile`) and `api` (`api/Dockerfile`, plus a Postgres database for sponsor applications via `DATABASE_URL`; `ADMIN_TOKEN` protects `GET /v1/sponsor-applications`). Domains: `dataschema.co` and `*.dataschema.co` → web, `api.dataschema.co` → api.

## License

Code: [Apache-2.0](LICENSE). RDS specification: CC BY 4.0 (see the `rds` repository). External standards keep their stewards' licenses.
