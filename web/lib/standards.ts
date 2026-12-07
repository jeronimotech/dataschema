import type { Lang } from "./sites";

type T = Record<Lang, string>;

export type StandardInfo = {
  id: "rds" | "mds" | "cds" | "gtfs" | "gbfs" | "wzdx" | "open311";
  acronym: string;
  name: string;
  accent: string;
  owned: boolean;
  legacy?: boolean;
  steward: string;
  stewardUrl: string;
  license: string;
  licenseUrl: string;
  official: { label: string; url: string }[];
  domain: T;
  summary: T;
  /** What the standard covers, as bullet points. */
  scope: Record<Lang, string[]>;
  /** How it relates to RDS / other standards. */
  relation?: T;
};

export const STANDARDS: StandardInfo[] = [
  {
    id: "rds",
    acronym: "RDS",
    name: "Report Data Specification",
    accent: "#E4572E",
    owned: true,
    steward: "Jerónimo",
    stewardUrl: "https://github.com/jeronimotech",
    license: "CC BY 4.0 · Apache-2.0",
    licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    official: [{ label: "GitHub · jeronimotech/rds", url: "https://github.com/jeronimotech/rds" }],
    domain: { en: "Citizen reports", es: "Reportes ciudadanos" },
    summary: {
      en: "An open standard for the reports people make about their city — from a car on the bike lane to a broken traffic light — and for what happens to them afterwards.",
      es: "Un estándar abierto para los reportes que la gente hace sobre su ciudad —desde un carro en la ciclorruta hasta un semáforo dañado— y para lo que pasa con ellos después.",
    },
    scope: {
      en: ["Report, Status Event and Public Report objects", "Shared, versioned category taxonomy", "Intake API, signed webhooks, public open-data feed", "Privacy classes and evidence integrity", "Migration kit from Open311 and interoperability with CDS"],
      es: ["Objetos Reporte, Evento de estado y Reporte público", "Taxonomía de categorías compartida y versionada", "API de recepción, webhooks firmados y feed público de datos abiertos", "Clases de privacidad e integridad de la evidencia", "Kit de migración desde Open311 e interoperabilidad con CDS"],
    },
  },
  {
    id: "mds",
    acronym: "MDS",
    name: "Mobility Data Specification",
    accent: "#2A6FDB",
    owned: false,
    steward: "Open Mobility Foundation",
    stewardUrl: "https://www.openmobilityfoundation.org",
    license: "CC BY 4.0",
    licenseUrl: "https://github.com/openmobilityfoundation/mobility-data-specification/blob/main/LICENSE",
    official: [
      { label: "openmobilityfoundation.org/about-mds", url: "https://www.openmobilityfoundation.org/about-mds/" },
      { label: "GitHub · mobility-data-specification", url: "https://github.com/openmobilityfoundation/mobility-data-specification" },
      { label: "GitHub · mds-openapi", url: "https://github.com/openmobilityfoundation/mds-openapi" },
    ],
    domain: { en: "Shared & on-demand mobility", es: "Movilidad compartida y bajo demanda" },
    summary: {
      en: "A set of APIs that lets cities exchange data with mobility operators — micromobility, car share, passenger services and delivery robots — to manage public space and enforce permits.",
      es: "Un conjunto de APIs para que las ciudades intercambien datos con operadores de movilidad —micromovilidad, carro compartido, servicios de pasajeros y robots de entrega— para gestionar el espacio público y hacer cumplir los permisos.",
    },
    scope: {
      en: ["Provider API (operator → city: trips, events, vehicle status)", "Agency API (operator pushes to the city in real time)", "Policy, Geography and Jurisdiction APIs (city → operators)", "Metrics and Reports APIs"],
      es: ["API Provider (operador → ciudad: viajes, eventos, estado de vehículos)", "API Agency (el operador envía a la ciudad en tiempo real)", "APIs Policy, Geography y Jurisdiction (ciudad → operadores)", "APIs Metrics y Reports"],
    },
    relation: {
      en: "RDS borrows MDS conventions (JSON Schema, OpenAPI, version headers). An RDS report about a shared vehicle can reference its MDS device or trip id.",
      es: "RDS toma convenciones de MDS (JSON Schema, OpenAPI, encabezados de versión). Un reporte RDS sobre un vehículo compartido puede referenciar su id de dispositivo o viaje en MDS.",
    },
  },
  {
    id: "cds",
    acronym: "CDS",
    name: "Curb Data Specification",
    accent: "#1F9D8B",
    owned: false,
    steward: "Open Mobility Foundation",
    stewardUrl: "https://www.openmobilityfoundation.org",
    license: "CC BY 4.0",
    licenseUrl: "https://github.com/openmobilityfoundation/curb-data-specification/blob/main/LICENCE",
    official: [
      { label: "openmobilityfoundation.org/about-cds", url: "https://www.openmobilityfoundation.org/about-cds/" },
      { label: "GitHub · curb-data-specification", url: "https://github.com/openmobilityfoundation/curb-data-specification" },
      { label: "GitHub · cds-openapi", url: "https://github.com/openmobilityfoundation/cds-openapi" },
    ],
    domain: { en: "Curb management", es: "Gestión del bordillo" },
    summary: {
      en: "Describes curb zones and their rules, and the events that happen at them — parking, loading, and since version 1.1, violations and citations.",
      es: "Describe las zonas de bordillo (curb zones) y sus reglas, y los eventos que ocurren en ellas: parqueo, cargue y, desde la versión 1.1, infracciones y comparendos.",
    },
    scope: {
      en: ["Curbs API: zones, areas, spaces, objects and policies", "Events API: occupancy, sessions, violations, citations (1.1)", "Metrics API: aggregated usage"],
      es: ["API Curbs: zonas, áreas, espacios, objetos y políticas", "API Events: ocupación, sesiones, infracciones, comparendos (1.1)", "API Metrics: uso agregado"],
    },
    relation: {
      en: "RDS and CDS meet on illegal parking: a citizen report can be turned into a CDS violation event, and a CDS citation flows back to the reporter as an RDS status event.",
      es: "RDS y CDS se encuentran en el mal parqueo: un reporte ciudadano puede convertirse en un evento de infracción CDS, y un comparendo CDS vuelve al reportante como un evento de estado RDS.",
    },
  },
  {
    id: "gtfs",
    acronym: "GTFS",
    name: "General Transit Feed Specification",
    accent: "#6B4FBB",
    owned: false,
    steward: "MobilityData · GTFS community",
    stewardUrl: "https://gtfs.org",
    license: "Apache-2.0",
    licenseUrl: "https://github.com/google/transit/blob/master/LICENSE",
    official: [
      { label: "gtfs.org", url: "https://gtfs.org" },
      { label: "GitHub · google/transit", url: "https://github.com/google/transit" },
      { label: "MobilityData GTFS Validator", url: "https://gtfs-validator.mobilitydata.org" },
    ],
    domain: { en: "Public transport", es: "Transporte público" },
    summary: {
      en: "The common format for public transport schedules (GTFS Schedule) and real-time updates (GTFS Realtime), used by journey planners worldwide.",
      es: "El formato común para horarios de transporte público (GTFS Schedule) y actualizaciones en tiempo real (GTFS Realtime), usado por los planificadores de viaje en todo el mundo.",
    },
    scope: {
      en: ["Schedule: agencies, stops, routes, trips, stop times, calendars, fares, shapes", "Realtime: trip updates, vehicle positions, service alerts"],
      es: ["Schedule: agencias, paradas, rutas, viajes, horarios, calendarios, tarifas, trazados", "Realtime: actualizaciones de viaje, posiciones de vehículos, alertas de servicio"],
    },
    relation: {
      en: "RDS reports about transit service (e.g. a bus that did not stop) reference the GTFS stop through location.place_ref = gtfs:stop.",
      es: "Los reportes RDS sobre el servicio de transporte (p. ej. un bus que no paró) referencian la parada GTFS mediante location.place_ref = gtfs:stop.",
    },
  },
  {
    id: "gbfs",
    acronym: "GBFS",
    name: "General Bikeshare Feed Specification",
    accent: "#2E9E4F",
    owned: false,
    steward: "MobilityData",
    stewardUrl: "https://mobilitydata.org",
    license: "CC BY 3.0",
    licenseUrl: "https://github.com/MobilityData/gbfs/blob/master/LICENSE",
    official: [
      { label: "gbfs.org", url: "https://gbfs.org" },
      { label: "GitHub · MobilityData/gbfs", url: "https://github.com/MobilityData/gbfs" },
      { label: "GitHub · gbfs-json-schema", url: "https://github.com/MobilityData/gbfs-json-schema" },
    ],
    domain: { en: "Shared bikes & scooters (public feeds)", es: "Bicis y patinetas compartidas (feeds públicos)" },
    summary: {
      en: "Real-time, public feeds of shared mobility systems: where stations and vehicles are, what is available, prices and rules.",
      es: "Feeds públicos y en tiempo real de sistemas de movilidad compartida: dónde están las estaciones y vehículos, qué hay disponible, precios y reglas.",
    },
    scope: {
      en: ["System information, regions, pricing, alerts", "Station information and status", "Vehicle types and vehicle status", "Geofencing zones"],
      es: ["Información del sistema, regiones, precios, alertas", "Información y estado de estaciones", "Tipos de vehículo y estado de vehículos", "Zonas de geocerca"],
    },
  },
  {
    id: "wzdx",
    acronym: "WZDx",
    name: "Work Zone Data Exchange",
    accent: "#D98E04",
    owned: false,
    steward: "U.S. DOT · WZDx community",
    stewardUrl: "https://github.com/usdot-jpo-ode/wzdx",
    license: "CC0 1.0",
    licenseUrl: "https://github.com/usdot-jpo-ode/wzdx/blob/main/LICENSE",
    official: [{ label: "GitHub · usdot-jpo-ode/wzdx", url: "https://github.com/usdot-jpo-ode/wzdx" }],
    domain: { en: "Road works & closures", es: "Obras y cierres viales" },
    summary: {
      en: "A GeoJSON format for publishing work zones, lane closures and road restrictions so that navigation apps and connected vehicles know about them.",
      es: "Un formato GeoJSON para publicar obras, cierres de carril y restricciones viales, para que las apps de navegación y los vehículos conectados las conozcan.",
    },
    scope: {
      en: ["Work zone feed (road events)", "Device feed (arrow boards, cameras, signs)", "Road restriction feed"],
      es: ["Feed de obras (eventos viales)", "Feed de dispositivos (flechas, cámaras, señales)", "Feed de restricciones viales"],
    },
  },
  {
    id: "open311",
    acronym: "Open311",
    name: "Open311 GeoReport v2",
    accent: "#8A8A8A",
    owned: false,
    legacy: true,
    steward: "Open311 community",
    stewardUrl: "https://wiki.open311.org/GeoReport_v2",
    license: "—",
    licenseUrl: "https://wiki.open311.org/GeoReport_v2",
    official: [{ label: "wiki.open311.org/GeoReport_v2", url: "https://wiki.open311.org/GeoReport_v2" }],
    domain: { en: "Service requests (legacy)", es: "Solicitudes de servicio (legado)" },
    summary: {
      en: "The pioneering API for 311 service requests. Largely unmaintained today; for citizen reports we recommend RDS and provide a complete migration kit.",
      es: "La API pionera para solicitudes de servicio 311. Hoy sin mantenimiento activo; para reportes ciudadanos recomendamos RDS y ofrecemos un kit completo de migración.",
    },
    scope: { en: [], es: [] },
  },
];

export const byId = (id: string) => STANDARDS.find((s) => s.id === id);
