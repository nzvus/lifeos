/**
 * A device's «Annulla» token begins so (`asks.ts`; change `2026-12-18-acqua-local`, slice 8):
 * never a server's, which are sealed (`_server/undo.ts`). Its own file, so the page that tells
 * the two apart carries none of the worker's code.
 */
export const DEVICE_TOKEN = "device:";
