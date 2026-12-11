import fs from "node:fs";
import path from "node:path";
import { API_PUBLIC, VERSIONS, mdLead, origin, pageUrl } from "./seo";
import type { Site } from "./sites";
import { SPECS_DIR, listDocs } from "./specs";
import { STANDARDS, type StandardInfo, byId } from "./standards";

const RDS = origin("rds");
const docFile = (lang: "en" | "es") =>
  fs.readdirSync(path.join(SPECS_DIR, "rds", "docs", lang)).filter((f) => f.endsWith(".md")).sort();

const ABOUT =
  "dataschema.co is an independent directory and multi-version validator for the open data standards that cities, " +
  "transport agencies, mobility operators and civic apps use to exchange data (MDS, CDS, GTFS, GBFS, WZDx and the legacy " +
  "Open311 GeoReport v2). It is also the home of RDS (Report Data Specification), a new open standard for citizen reports " +
  "maintained by Jerónimo, an open-source govtech group from Colombia. dataschema.co is not affiliated with the stewards of " +
  "the external standards (Open Mobility Foundation, MobilityData, U.S. DOT); each standard keeps its steward's license.";

function stdLine(s: StandardInfo) {
  const url = s.legacy ? pageUrl("www", "en", "") + "#standards" : pageUrl(s.id as Site, "en", "");
  return `- [${s.acronym} — ${s.name}](${url}): ${s.summary.en} Steward: ${s.steward}. License: ${s.license}. Versions validated: ${VERSIONS[s.id].join(", ")}.`;
}

const API_SECTION = `## API (free, no key, CORS enabled)

- [OpenAPI 3.1 description](${API_PUBLIC}/openapi.json) · [interactive docs](${API_PUBLIC}/docs)
- \`GET ${API_PUBLIC}/v1/standards\`: every standard and the versions it can validate.
- \`GET ${API_PUBLIC}/v1/standards/{standard}/{version}/types\`: document types for one version (e.g. \`mds/1.2.0\` → \`provider/trips\`, …).
- \`POST ${API_PUBLIC}/v1/validate/{standard}/{version}/{doc_type}\` with a JSON body: returns \`{"valid": bool, "errors": [{"path", "message", …}]}\`. Examples: \`rds/0.3/report\`, \`mds/2.0/trip\`, \`cds/1.1/curb_event\`, \`gbfs/2.3/station_status\`, \`wzdx/4.2/WorkZoneFeed\`, \`open311/georeport-v2/service-requests\`.
- \`POST ${API_PUBLIC}/v1/validate/gtfs/schedule\` (multipart field \`file\`, a GTFS zip): structural checks (files, columns, keys, references, formats).
- Conversions: \`POST /v1/convert/open311-to-rds\`, \`/v1/convert/rds-to-open311\`, \`/v1/convert/rds-to-cds-event\`, \`/v1/convert/cds-event-to-rds-status\`.
- \`GET ${API_PUBLIC}/v1/implementations[?standard=gtfs]\`: GeoJSON of known implementations (source and license on every feature).`;

export function llmsTxt(site: Site): string {
  if (site === "www" || site === "validator") {
    const owned = STANDARDS.filter((s) => s.owned), ext = STANDARDS.filter((s) => !s.owned && !s.legacy), legacy = STANDARDS.filter((s) => s.legacy);
    return `# dataschema.co

> ${ABOUT}

Key facts:
- Validation is multi-version: data is checked against the exact version a city or operator implements, not only the latest. Official schemas are pinned to exact commits of each steward's repository.
- Web validator: ${pageUrl("validator", "en", "")} · API: ${API_PUBLIC}
- Implementations map: ${pageUrl("www", "en", "map")} (4,000+ places, official registries plus community reports verified with evidence; community-only entries are marked as such).
- Every page exists in English (/en) and Spanish (/es).

## Our standard

${owned.map(stdLine).join("\n")}
- [RDS full specification for LLMs](${RDS}/llms-full.txt)

## External standards (directory, with attribution)

${ext.map(stdLine).join("\n")}

## Legacy

${legacy.map(stdLine).join("\n")}
- [Migrating from Open311 GeoReport v2 to RDS](${RDS}/docs/en/06-migrate-from-open311.md)

${API_SECTION}

## Optional

- [Report a place that implements a standard](${pageUrl("www", "en", "map/report")})
- [Source code: jeronimotech/dataschema](https://github.com/jeronimotech/dataschema) (Apache-2.0)
- [RDS repository: jeronimotech/rds](https://github.com/jeronimotech/rds) (spec CC BY 4.0, schemas Apache-2.0)
- [Spanish home page](${pageUrl("www", "es", "")})
`;
  }

  if (site === "rds") {
    const s = byId("rds")!;
    const docs = listDocs("en");
    const files = docFile("en");
    return `# RDS — Report Data Specification

> ${s.summary.en} RDS 0.3 is a published release (pre-1.0), maintained by Jerónimo (founding sponsor) and being implemented by Salvajes en la Vía, the report receiver of Bogotá's Mobility Secretariat (SDM), and by Multando.com, the open-source client it came from (conformance self-declared, verification pending). Sponsors: Jerónimo (founding), Multando (engineering), sabidurAI and Rumbo Digital (implementation), Trufi Association (communications). It replaces the unmaintained Open311 GeoReport v2 and interoperates with CDS 1.1 for parking violations. Spec: CC BY 4.0. Schemas and code: Apache-2.0.

Key facts:
- Objects: Report, Status Event (event-sourced lifecycle: submitted → received → under_review → accepted → in_progress → resolved/rejected/duplicate/referred/withdrawn → closed) and Public Report (privacy-scrubbed projection).
- Shared dot-code category taxonomy (e.g. \`traffic.parking.bike_lane\`), with stable and provisional codes, names in English and Spanish.
- Privacy classes (public, restricted, sensitive); evidence carries a SHA-256 hash.
- Interfaces: Intake API, HMAC-signed webhooks, Public Feed API. Conformance levels: Core, Intake, Webhooks, Feed. Version header: \`RDS-Version\`.
- Validate: \`POST ${API_PUBLIC}/v1/validate/rds/0.3/report\` (also \`status-event\`, \`public-report\`).

## Specification (Markdown)

${docs.map((d, i) => `- [${d.title}](${RDS}/docs/en/${files[i]}): ${mdLead(d.body).slice(0, 220)}`).join("\n")}

## Machine-readable

- [Report JSON Schema](${RDS}/schemas/0.3/report.json) · [Status Event](${RDS}/schemas/0.3/status-event.json) · [Public Report](${RDS}/schemas/0.3/public-report.json) · [Common definitions](${RDS}/schemas/0.3/common.json)
- [Category taxonomy](${RDS}/taxonomy/0.3/categories.json)
- [OpenAPI 3.1 (intake, feed, webhooks)](${RDS}/openapi/0.3/rds.yaml)
- Examples: [report](${RDS}/examples/0.3/report.traffic.json), [resolved status event](${RDS}/examples/0.3/status-event.resolved.json), [public report](${RDS}/examples/0.3/public-report.json), [Open311 request](${RDS}/examples/0.3/open311.service-request.json), [Open311 service-code map](${RDS}/examples/0.3/open311.service-code-map.csv)

## Optional

- [Full specification in one file](${RDS}/llms-full.txt)
- [Especificación en español](${pageUrl("rds", "es", "")}): ${docFile("es").map((f) => `${RDS}/docs/es/${f}`).join(", ")}
- [Become a sponsor](${pageUrl("rds", "en", "sponsor")})
- [dataschema.co directory](${pageUrl("www", "en", "")})
`;
  }

  const s = byId(site)!;
  return `# ${s.acronym} — ${s.name}

> ${s.summary.en} Steward: ${s.steward} (${s.stewardUrl}). License: ${s.license}. This page on dataschema.co is an independent directory entry with attribution; the official specification lives with the steward.

Scope:
${s.scope.en.map((x) => `- ${x}`).join("\n")}
${s.relation ? `\nRelation to other standards: ${s.relation.en}\n` : ""}
Versions validated by dataschema.co: ${VERSIONS[s.id].join(", ")} (any published version, not only the latest).

## Official sources

${s.official.map((o) => `- [${o.label}](${o.url})`).join("\n")}

## Validate

- Web: ${pageUrl("validator", "en", "")}?standard=${s.id}
- API: ${s.id === "gtfs" ? `\`POST ${API_PUBLIC}/v1/validate/gtfs/schedule\` (multipart zip)` : `\`GET ${API_PUBLIC}/v1/standards/${s.id}/{version}/types\`, then \`POST ${API_PUBLIC}/v1/validate/${s.id}/{version}/{doc_type}\``}
- Where it is implemented: ${pageUrl("www", "en", "map")}?standard=${s.id} · GeoJSON: ${API_PUBLIC}/v1/implementations?standard=${s.id}

## Optional

- [dataschema.co directory](${pageUrl("www", "en", "")})
- [Spanish version](${pageUrl(site, "es", "")})
`;
}

export function llmsFullTxt(site: Site): string {
  const head = llmsTxt(site);
  if (site !== "rds" && site !== "www") return head;
  const body = docFile("en")
    .map((f) => fs.readFileSync(path.join(SPECS_DIR, "rds", "docs", "en", f), "utf8").replace(/^---\n[\s\S]*?\n---\n?/, ""))
    .join("\n\n---\n\n");
  return `${head}\n\n---\n\n# RDS 0.3 — full specification (English)\n\nSource: ${RDS}/docs/en/ · License: CC BY 4.0\n\n${body}\n`;
}
