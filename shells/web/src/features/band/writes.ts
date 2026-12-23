/**
 * The band's switch (W-233, BD-44). `true`: each run of the phone app sends the days, the nights
 * and the body's days that are new, and the server writes them into the user's voci (`putBand`).
 * `false`: nothing is sent, the server refuses, and Impostazioni shows what would be written.
 * It is turned on by the user's own yes, and by this line alone.
 */
export const BAND_WRITES: boolean = false;
