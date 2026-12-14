/**
 * A brand's colour (his 30 Nov «ogni marca ha un colore diverso e ogni confezione è una
 * gradazione»): the food's brands in the order of their ids take the hues far from the macros'
 * (pink, gold, blue, green) and herb's — coral, cyan, violet — at the identity lightness
 * (VIS-105), so two brands of one food never share one; a confezione a lighter shade. Moved from
 * the Library's boxes (4 Dec) so a line's brand list draws the same tiles (his «stesso codice»).
 */
const BRAND_HUES = [30, 200, 295] as const;
export function brandTint(n: number, shade: "marca" | "confezione" = "marca"): string {
  const hue = BRAND_HUES[n % BRAND_HUES.length]!;
  return shade === "marca" ? `oklch(0.78 0.112 ${hue})` : `oklch(0.88 0.06 ${hue})`;
}
