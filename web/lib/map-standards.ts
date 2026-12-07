import { STANDARDS } from "./standards";

/** Standards shown on the implementations map (plain data, safe to pass to client components). */
export const MAP_STANDARDS = STANDARDS.filter((s) => s.id !== "open311").map(({ id, acronym, name, accent }) => ({ id, acronym, name, accent }));
