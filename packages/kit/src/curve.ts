/**
 * One smooth line for every chart of the kit (his §262–§263: «molto piu belli»): Catmull-Rom
 * through the points as cubic Béziers, so a line breathes instead of breaking at each value. Pure.
 */
const r2 = (n: number) => Math.round(n * 100) / 100;

export function curve(p: [number, number][]): string {
  if (p.length < 2) return "";
  let d = `M${r2(p[0]![0])},${r2(p[0]![1])}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] ?? p[i]!;
    const b = p[i]!;
    const c = p[i + 1]!;
    const e = p[i + 2] ?? c;
    d +=
      ` C${r2(b[0] + (c[0] - a[0]) / 6)},${r2(b[1] + (c[1] - a[1]) / 6)}` +
      ` ${r2(c[0] - (e[0] - b[0]) / 6)},${r2(c[1] - (e[1] - b[1]) / 6)} ${r2(c[0])},${r2(c[1])}`;
  }
  return d;
}
