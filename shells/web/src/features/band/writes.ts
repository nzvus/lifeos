/**
 * The band's two switches (W-233, BD-44), on since the user's own yes of 23 Dec. Off again: both to
 * `false`, then `scripts/band/rows.ts --bin` takes away what was written.
 *
 * `BAND_WRITES`: each run of the phone app sends the days, the nights and the body's days that are
 * new, and the server writes them into the user's voci (`putBand`). Off: nothing is sent and the
 * server refuses.
 */
export const BAND_WRITES: boolean = true;

/**
 * What Oggi shows of the band (`features/day/band-row.ts`): the row an address opens, where the
 * tiles of Impostazioni lead. «Parametri vitali» has a switch of its own (`core/band/shown.ts`).
 */
export const BAND_SHOWN: boolean = true;
