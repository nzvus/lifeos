/**
 * core/shapes.ts — an id and a day as text, checked before anything is asked with them: what comes
 * from an address or a form is not known to be either. Written once (PRD-53).
 */

/** A row's id. */
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A day written «2026-12-24»; whether it exists (30 February) is `parseDate`'s to say. */
export const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
