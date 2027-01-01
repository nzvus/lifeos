/** core/band/seal.ts — the value that holds what the band said (`said.ts`), its name alone: the registry
 *  reads it on every page, and with it came the checker of what it holds (zod, 30 KB packed).
 *  Declared `internal` in the registry, on no sheet and no box. */
export const SEAL = "bandRead";
