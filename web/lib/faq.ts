import { API_PUBLIC, VERSIONS } from "./seo";
import type { Lang } from "./sites";
import { byId } from "./standards";

export type QA = { q: string; a: string };

export function homeFaq(lang: Lang): QA[] {
  const v = (id: string) => VERSIONS[id].join(", ");
  return lang === "es"
    ? [
        { q: "¿Qué es dataschema.co?", a: "Un directorio independiente y un validador multiversión de los estándares de datos abiertos que usan ciudades, entidades de tránsito, operadores de movilidad y apps cívicas: MDS, CDS, GTFS, GBFS, WZDx y el antiguo Open311 GeoReport v2. También es la casa de RDS, el estándar abierto de reportes ciudadanos que mantiene Jerónimo." },
        { q: "¿Qué versiones puedo validar?", a: `Cualquier versión publicada, no solo la última: MDS ${v("mds")}; CDS ${v("cds")}; GBFS ${v("gbfs")}; WZDx ${v("wzdx")}; GTFS Schedule; Open311 GeoReport v2 y RDS ${v("rds")}. Los esquemas oficiales están fijados a commits exactos del repositorio de cada estándar.` },
        { q: "¿dataschema.co pertenece a la Open Mobility Foundation o a MobilityData?", a: "No. dataschema.co es un proyecto independiente de Jerónimo. Cada estándar externo se presenta con atribución completa y conserva la licencia de su responsable; la especificación oficial siempre vive en el sitio de ese responsable." },
        { q: "¿Hay una API para validar datos?", a: `Sí, gratuita y sin llave: ${API_PUBLIC}. Envía un documento JSON con POST a /v1/validate/{estándar}/{versión}/{tipo} y recibes si es válido y la lista de errores. Los feeds GTFS se validan subiendo el zip a /v1/validate/gtfs/schedule. La descripción OpenAPI está en ${API_PUBLIC}/openapi.json.` },
        { q: "¿Dónde se usan estos estándares?", a: "El mapa de implementaciones de dataschema.co muestra más de 4.000 lugares, a partir de registros oficiales (Mobility Database, el registro WZDx del USDOT, la lista de ciudades de la OMF) y de reportes de la comunidad verificados con evidencia. Cualquiera puede reportar un lugar nuevo." },
      ]
    : [
        { q: "What is dataschema.co?", a: "An independent directory and multi-version validator for the open data standards that cities, transit agencies, mobility operators and civic apps use: MDS, CDS, GTFS, GBFS, WZDx and the legacy Open311 GeoReport v2. It is also the home of RDS, the open standard for citizen reports maintained by Jerónimo." },
        { q: "Which versions can I validate?", a: `Any published version, not just the latest: MDS ${v("mds")}; CDS ${v("cds")}; GBFS ${v("gbfs")}; WZDx ${v("wzdx")}; GTFS Schedule; Open311 GeoReport v2 and RDS ${v("rds")}. Official schemas are pinned to exact commits of each standard's repository.` },
        { q: "Is dataschema.co part of the Open Mobility Foundation or MobilityData?", a: "No. dataschema.co is an independent project by Jerónimo. Every external standard is presented with full attribution and keeps its steward's license; the official specification always lives on the steward's site." },
        { q: "Is there an API to validate data?", a: `Yes, free and keyless: ${API_PUBLIC}. POST a JSON document to /v1/validate/{standard}/{version}/{type} and get back whether it is valid plus a list of errors. GTFS feeds are validated by uploading the zip to /v1/validate/gtfs/schedule. The OpenAPI description is at ${API_PUBLIC}/openapi.json.` },
        { q: "Where are these standards used?", a: "The dataschema.co implementations map shows 4,000+ places, built from official registries (Mobility Database, the U.S. DOT WZDx registry, the OMF list of cities) and community reports verified with evidence. Anyone can report a new place." },
      ];
}

export function rdsFaq(lang: Lang): QA[] {
  return lang === "es"
    ? [
        { q: "¿Qué es RDS (Report Data Specification)?", a: "Un estándar abierto para los reportes que la gente hace sobre su ciudad —un carro sobre la ciclorruta, un semáforo dañado, un hueco— y para todo lo que pasa con ellos después: recepción, revisión, remisión a la entidad competente y resultado. Empieza por tránsito y está pensado para cualquier tema urbano." },
        { q: "¿Por qué no usar Open311 GeoReport v2?", a: "GeoReport v2 se publicó en 2010 y ya no se mantiene. No tiene historial de estados, clases de privacidad, integridad de la evidencia, taxonomía compartida ni webhooks. RDS cubre todo eso e incluye un kit de migración: tabla de equivalencias, conversor Open311↔RDS en la API y guía paso a paso." },
        { q: "¿Cómo se relaciona RDS con CDS?", a: "CDS 1.1 (Curb Data Specification, de la OMF) tiene eventos de infracción de estacionamiento en la vía. Un reporte RDS de mal parqueo se puede convertir en un evento CDS vehicle_violation_start, y los eventos CDS se pueden convertir en eventos de estado RDS. La API de dataschema.co hace ambas conversiones." },
        { q: "¿Quién mantiene y quién usa RDS?", a: "Lo mantiene Jerónimo, que también es su sponsor fundador. Están en implementación Salvajes en la Vía, el receptor de reportes de la Secretaría Distrital de Movilidad de Bogotá, y Multando.com, el proyecto de código abierto del que salió y que será cliente. Su conformidad es autodeclarada hasta que Jerónimo la verifique. Lo apoyan como sponsors Multando (ingeniería), sabidurAI y Rumbo Digital (implementación) y Trufi Association (comunicación y difusión); cualquier organización puede postularse." },
        { q: "¿Qué licencia tiene RDS?", a: "La especificación es CC BY 4.0; los esquemas JSON, la OpenAPI y el código son Apache-2.0. Se puede implementar libremente, también en productos comerciales." },
        { q: "¿Cómo valido un reporte RDS?", a: `En el validador web de dataschema.co o con la API: POST ${API_PUBLIC}/v1/validate/rds/0.3/report con el JSON del reporte. También se validan status-event y public-report.` },
      ]
    : [
        { q: "What is RDS (Report Data Specification)?", a: "An open standard for the reports people make about their city — a car on the bike lane, a broken traffic light, a pothole — and for everything that happens to them afterwards: intake, review, referral to the competent agency and outcome. It starts with traffic and is designed for any city topic." },
        { q: "Why not use Open311 GeoReport v2?", a: "GeoReport v2 was published in 2010 and is no longer maintained. It has no status history, privacy classes, evidence integrity, shared taxonomy or webhooks. RDS covers all of that and ships a migration kit: a mapping table, an Open311↔RDS converter in the API and a step-by-step guide." },
        { q: "How does RDS relate to CDS?", a: "CDS 1.1 (the OMF Curb Data Specification) has curb parking-violation events. An RDS parking report can be converted into a CDS vehicle_violation_start event, and CDS events can be converted into RDS status events. The dataschema.co API does both conversions." },
        { q: "Who maintains and who uses RDS?", a: "It is maintained by Jerónimo, also its founding sponsor. It is being implemented by Salvajes en la Vía, the report receiver of Bogotá's District Mobility Secretariat (SDM), and by Multando.com, the open-source project it came from, as a client. Their conformance is self-declared until Jerónimo verifies it. Multando (engineering), sabidurAI and Rumbo Digital (implementation) and Trufi Association (communications and outreach) support it as sponsors; any organisation can apply." },
        { q: "What is the RDS license?", a: "The specification is CC BY 4.0; the JSON Schemas, the OpenAPI description and the code are Apache-2.0. It can be implemented freely, including in commercial products." },
        { q: "How do I validate an RDS report?", a: `With the dataschema.co web validator or the API: POST ${API_PUBLIC}/v1/validate/rds/0.3/report with the report JSON. status-event and public-report are validated too.` },
      ];
}

export function standardFaq(id: string, lang: Lang): QA[] {
  const s = byId(id)!;
  const es = lang === "es";
  const versions = VERSIONS[id].join(", ");
  const api = id === "gtfs" ? `${API_PUBLIC}/v1/validate/gtfs/schedule` : `${API_PUBLIC}/v1/validate/${id}/{version}/{doc_type}`;
  return es
    ? [
        { q: `¿Qué es ${s.acronym}?`, a: `${s.acronym} (${s.name}): ${s.summary.es}` },
        { q: `¿Quién mantiene ${s.acronym} y con qué licencia?`, a: `Lo mantiene ${s.steward}, con licencia ${s.license}. dataschema.co es un directorio independiente; la especificación oficial está en el sitio de ${s.steward}.` },
        { q: `¿Qué versiones de ${s.acronym} puedo validar?`, a: `dataschema.co valida ${versions}: cualquier versión publicada, no solo la última, con los esquemas oficiales fijados a commits exactos. En la web o con la API: ${api}.` },
        { q: `¿Dónde se usa ${s.acronym}?`, a: `El mapa de implementaciones de dataschema.co muestra las ciudades, entidades y operadores que usan ${s.acronym}, a partir de registros oficiales y reportes verificados de la comunidad.` },
      ]
    : [
        { q: `What is ${s.acronym}?`, a: `${s.acronym} (${s.name}): ${s.summary.en}` },
        { q: `Who maintains ${s.acronym} and under what license?`, a: `It is maintained by ${s.steward}, under ${s.license}. dataschema.co is an independent directory; the official specification is on ${s.steward}'s site.` },
        { q: `Which ${s.acronym} versions can I validate?`, a: `dataschema.co validates ${versions} — any published version, not just the latest — with official schemas pinned to exact commits. On the web or with the API: ${api}.` },
        { q: `Where is ${s.acronym} used?`, a: `The dataschema.co implementations map shows the cities, agencies and operators using ${s.acronym}, from official registries and community reports verified with evidence.` },
      ];
}
