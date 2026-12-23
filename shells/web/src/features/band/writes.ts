/**
 * The band's switch (W-233, BD-44). `true`: each run of the phone app sends the days, the nights
 * and the body's days that are new, and the server writes them into the user's voci (`putBand`).
 * `false`: nothing is sent and the server refuses.
 * It is turned on by the user's own yes, and by this line alone.
 */
export const BAND_WRITES: boolean = false;

/**
 * The row in Impostazioni and the reading of the file with nothing written: what would be, on the
 * phone. Off until the user has seen the row's photos (design.md 3); `BAND_WRITES` turns it on too.
 */
export const BAND_SHOWN: boolean = false;
