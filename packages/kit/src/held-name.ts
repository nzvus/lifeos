/**
 * The cookie in which the phone says which lists it holds (ADR-0066, DT-62). Its own file, with
 * no «use client»: the server reads the name too, and a constant of a client file reaches the
 * server as a reference, not as its text.
 */
export const HELD_COOKIE = "held";
