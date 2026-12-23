/**
 * A colour a page hands to a chart or a strip, by what it means, never by its value: the drawing
 * owns the values (`styles/tokens.css`). A judged state is `F.tone`'s, a brand `brandTint`'s.
 */
export type Tint =
  | "ink"
  | "muted"
  | "hairline"
  | "kcal"
  | `muscle-${string}`
  | `moment-${string}`
  | `macro-${"protein" | "carbs" | "fat" | "fiber"}`
  | `heat-${"danger" | "bad" | "fair" | "good"}`
  | `crit-${number}`;

export const tint = (of: Tint) => `var(--${of})`;
