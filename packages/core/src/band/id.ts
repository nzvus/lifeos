/**
 * core/band/id.ts — a fact's id, made from what it is (W-233): the owner, the band, the series
 * and the time, so the same fact read twice is the same row. Not a secret and not a proof
 * against someone looking for a clash: 122 bits, against two facts meeting by chance.
 */

/** Four 32-bit words of a text (cyrb128, public domain). */
function words(text: string): [number, number, number, number] {
  let [a, b, c, d] = [1779033703, 3144134277, 1013904242, 2773480762];
  for (let i = 0; i < text.length; i++) {
    const k = text.charCodeAt(i);
    a = b ^ Math.imul(a ^ k, 597399067);
    b = c ^ Math.imul(b ^ k, 2869860233);
    c = d ^ Math.imul(c ^ k, 951274213);
    d = a ^ Math.imul(d ^ k, 2716044179);
  }
  a = Math.imul(c ^ (a >>> 18), 597399067);
  b = Math.imul(d ^ (b >>> 22), 2869860233);
  c = Math.imul(a ^ (c >>> 17), 951274213);
  d = Math.imul(b ^ (d >>> 19), 2716044179);
  a ^= b ^ c ^ d;
  return [a >>> 0, (b ^ a) >>> 0, (c ^ a) >>> 0, (d ^ a) >>> 0];
}

const hexOf = (text: string) =>
  words(text)
    .map((w) => w.toString(16).padStart(8, "0"))
    .join("");

/** The parts as a uuid of version 8 (RFC 9562: made by the application's own rule). */
export function factId(...parts: readonly (string | number)[]): string {
  const h = hexOf(JSON.stringify(parts));
  const variant = "89ab"[parseInt(h[16]!, 16) & 3]!;
  return [
    h.slice(0, 8),
    h.slice(8, 12),
    "8" + h.slice(13, 16),
    variant + h.slice(17, 20),
    h.slice(20),
  ].join("-");
}

/** A short print of a text, to tell whether it has changed. */
export const printOf = (text: string) => hexOf(text).slice(0, 16);
