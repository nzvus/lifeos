// A small tile joined to the part under it, as a folder's tab to its sheet (PAT-13, `kinds.md` 9):
// one ground, with no notch where the part's round corner stands under the tile's edge, no step past
// the part, no gap and no double ground between the two (W-219, the user's 27 Dec: «difetto grafico
// come vedi»). Measured from the DOM on what is in sight, in the page: `page.evaluate(joinsInPage)`.
// Used by `ui-check.mjs` and, on every tile the gallery can grow, by `e2e/layout.spec.ts`.
export function joinsInPage() {
  const OFF = 0.5; // px the eye does not see
  /** The tiles that run down into a part, and where that part is. */
  const TABS = {
    ".k-timeday.opened": (t) => t.closest(".k-time").querySelector(".k-timeground"),
    ".k-grown": (t) =>
      [t, t.parentElement]
        .map((x) => x.nextElementSibling)
        .find((x) => x?.matches(".k-grownpart")),
  };
  /** What the rows round a tile let show of it, across. */
  const window = (el) => {
    let [left, right, bottom] = [-Infinity, Infinity, Infinity];
    for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
      const cs = getComputedStyle(up);
      const inset = /^inset\(([^)]*)\)/.exec(cs.clipPath)?.[1].split(" ").map(parseFloat);
      if (cs.overflowX === "visible" && !inset) continue;
      const r = up.getBoundingClientRect();
      const side = inset?.[1] ?? inset?.[0] ?? 0;
      left = Math.max(left, r.left + (inset?.[3] ?? side));
      right = Math.min(right, r.right - side);
      bottom = Math.min(bottom, r.bottom - (inset?.[2] ?? inset?.[0] ?? 0));
    }
    return { left, right, bottom };
  };
  /** Where its ground ends: its own box, a shadow with no blur, what it draws under itself. */
  const endOf = (el) => {
    const r = el.getBoundingClientRect();
    const down = /(-?[\d.]+)px (-?[\d.]+)px 0px 0px(?! inset)/.exec(
      getComputedStyle(el).boxShadow,
    );
    const after = getComputedStyle(el, "::after");
    const drawn =
      after.content !== "none" &&
      after.position === "absolute" &&
      !/rgba\(0, 0, 0, 0\)/.test(after.backgroundColor);
    return Math.max(
      r.bottom + (down ? parseFloat(down[2]) : 0),
      drawn ? r.top + parseFloat(after.top) + parseFloat(after.height) : -Infinity,
    );
  };
  /** How far under the part's top its round corner still is, `at` px in from its side. */
  const under = (radius, at) =>
    at >= radius ? 0 : radius - Math.sqrt(radius ** 2 - (radius - Math.max(0, at)) ** 2);

  const found = [];
  for (const [tab, partOf] of Object.entries(TABS))
    for (const t of document.querySelectorAll(tab)) {
      const part = partOf(t);
      if (!part || !part.getBoundingClientRect().width) continue;
      const [r, p, w] = [
        t.getBoundingClientRect(),
        part.getBoundingClientRect(),
        window(t),
      ];
      const [left, right] = [Math.max(r.left, w.left), Math.min(r.right, w.right)];
      if (right - left <= OFF) continue;
      const cs = getComputedStyle(part);
      const name = `${tab} «${(t.textContent ?? "").trim().slice(0, 18)}»: `;
      const say = (what, by) =>
        by > OFF && found.push(name + what + " " + by.toFixed(1) + " px");
      say("past its part at the start", p.left - left);
      say("past its part at the end", right - p.right);
      say(
        "a notch at the start",
        under(parseFloat(cs.borderTopLeftRadius), left - p.left),
      );
      say(
        "a notch at the end",
        under(parseFloat(cs.borderTopRightRadius), p.right - right),
      );
      const end = Math.min(endOf(t), w.bottom);
      say("a gap over its part", p.top - end);
      say("over its part, two grounds", end - p.top);
      const ground = getComputedStyle(t).backgroundColor;
      if (ground !== cs.backgroundColor) found.push(name + "another ground");
    }
  return found;
}
