// VIS-90: what opens restyles itself, not the page. A rule under a `:has()`, or after a `+`, that
// ends in «any element» has the browser style every element of the page again at each thing that
// comes or goes: 900 of them on the day, 72–335 ms on a slowed processor (traced 23 Dec).
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync(new URL("../styles/kit.css", import.meta.url), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/\s+/g, " ");

/** Cut at each `on` that stands outside every bracket. */
function cut(text: string, on: RegExp): string[] {
  const out = [""];
  let depth = 0;
  for (const c of text) {
    if ("([".includes(c)) depth++;
    if (")]".includes(c)) depth--;
    if (depth === 0 && on.test(c)) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((x) => x.trim()).filter(Boolean);
}
/** A selector's last piece names no class, tag nor attribute it must have. */
const anything = (piece: string) =>
  !/[.\w[]/.test(
    piece.replace(/:(not|where|nth-[\w-]+)\((?:[^()]|\([^()]*\))*\)|::?[\w-]+$/g, ""),
  );

it("no rule under a :has() or after a + ends in any element", () => {
  const bad = [...css.matchAll(/([^{};@]+)\{/g)]
    .flatMap((m) => cut(m[1]!, /,/))
    .filter((sel) => {
      const last = cut(sel, /[ >+~]/).at(-1);
      if (!last || !anything(last)) return false;
      const before = sel.slice(0, sel.lastIndexOf(last));
      return before.includes(":has(") || /\+\s*$/.test(before);
    });
  expect(bad).toEqual([]);
});
