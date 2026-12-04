/**
 * A marca's colour (his 30 Nov «ogni marca ha un colore diverso e ogni confezione è una
 * gradazione»): the cibo's marche in the order of their ids take the hues far from the macros'
 * (pink, gold, blue, green) and herb's — coral, cyan, violet — at the identity lightness
 * (VIS-105), so two marche of one cibo never share one; a confezione a lighter shade. Moved from
 * the Elenco's boxes (4 Dec) so a riga's marca list draws the same tiles (his «stesso codice»).
 */
const BRAND_HUES = [30, 200, 295] as const;
export function brandTint(n: number, shade: "marca" | "confezione" = "marca"): string {
  const hue = BRAND_HUES[n % BRAND_HUES.length]!;
  return shade === "marca" ? `oklch(0.78 0.112 ${hue})` : `oklch(0.88 0.06 ${hue})`;
}
