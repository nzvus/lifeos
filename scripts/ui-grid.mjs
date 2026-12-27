// The rows of one card stand on one grid (VIS-111, PRD-31; the user, 27 Dec, on the sheet that ends
// a gym session: «troppo testo fuori tile, cose non allineate e non in griglie, e padding eccessivi»).
// Its loose text and its empty bands had a rule already (`measureConformity`, `siblingsInPage`), but
// `ui-check` opened no sheet; that its columns miss each other from row to row had none.

/**
 * Run in the page. In each card, the rows of two tiles or more, each against the next one down (a
 * tile alone in its row is passed over, and a row that slides: its tiles stand where the finger left them):
 * - columns: an edge between two tiles that misses the next row's by 2 to 12 px, where a grid would
 *   have one line; a bigger step is another column;
 * - ends: in an open sheet, a row that starts or ends off the sheet's own edges.
 * One line each. Text in no tile, tiles that touch, uneven gaps: the rules that were there.
 */
export function gridInPage() {
  const dialogs = [...document.querySelectorAll('.k-sheet[role="dialog"]')];
  const sheet = dialogs.at(-1);
  const roots = sheet ? [sheet] : [...document.querySelectorAll("main, .k-page")];
  const NEAR = 12;
  const px = (v) => parseFloat(v) || 0;
  const surface = (cs) =>
    cs.backgroundImage !== "none" ||
    !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
  const name = (el) =>
    (typeof el.className === "string" ? el.className : "").trim().split(/\s+/)[0] ||
    el.tagName.toLowerCase();
  // the row a finger slides sideways, full or not (its tiles are as wide as their words, over an
  // edge by chance); a body that scrolls down is «auto» both ways and is none
  const slides = (el, card) => {
    for (let up = el.parentElement; up && up !== card; up = up.parentElement) {
      const cs = getComputedStyle(up);
      if (!/auto|scroll/.test(cs.overflowX)) continue;
      if (cs.overflowY === "hidden" || up.scrollWidth > up.clientWidth + 1) return up;
    }
    return null;
  };
  const tiles = new Map();
  for (const root of roots)
    for (const el of root.querySelectorAll("*")) {
      if (
        el.closest(
          "svg, [role=img], .k-chart, .k-sky, .k-glyph, .k-week, .k-month, .k-rail",
        )
      )
        continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") continue;
      // a sheet's foot is its frame: its keys are the row
      if (el.matches(".k-sheet > .foot")) continue;
      if (/absolute|fixed/.test(cs.position)) continue;
      const r = el.getBoundingClientRect();
      if (r.width > 24 && r.height > 16 && surface(cs)) tiles.set(el, r);
    }
  const inside = new Map();
  for (const [el, r] of tiles) {
    let up = el.parentElement;
    while (up && !tiles.has(up) && !up.matches(".k-sheet, .k-page, main"))
      up = up.parentElement;
    if (!up) continue;
    inside.set(up, [...(inside.get(up) ?? []), { el, r }]);
  }
  const found = [];
  for (const [card, all] of inside) {
    const said =
      card.closest(".k-box")?.querySelector(".k-title") ??
      card.closest(".k-section, .k-block, .k-elenco, .k-sheet")?.querySelector("h2, h3");
    const words = (said?.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 24);
    const where = name(card) + (words ? ` «${words}»` : "");
    // the rows: what stands on one line, by half of its height
    const rows = [];
    for (const t of [...all].sort((a, b) => a.r.top - b.r.top)) {
      const on = rows.at(-1);
      const both = on ? Math.min(on.bottom, t.r.bottom) - Math.max(on.top, t.r.top) : 0;
      if (on && both > Math.min(on.bottom - on.top, t.r.height) / 2) on.tiles.push(t);
      else rows.push({ top: t.r.top, bottom: t.r.bottom, tiles: [t] });
    }
    // words that wrap in one line's box are no columns: each as wide as what it says
    const wraps = (r) => {
      const p = r.tiles[0].el.parentElement;
      return (
        getComputedStyle(p).flexWrap === "wrap" &&
        r.tiles.every((t) => t.el.parentElement === p)
      );
    };
    // a sheet's foot is a frame of its own, under its line: its keys follow no column
    const foot = (r) => r.tiles.some((t) => t.el.closest(".k-sheet > .foot"));
    const still = rows.filter(
      (r) => r.tiles.length > 1 && !foot(r) && !r.tiles.some((t) => slides(t.el, card)),
    );
    const edges = (r) => {
      const line = [...r.tiles].sort((a, b) => a.r.left - b.r.left);
      return line.slice(1).map((t, i) => ({
        from: line[i].r.right,
        to: t.r.left,
        by: name(line[i].el) + "|" + name(t.el),
      }));
    };
    for (let i = 1; i < still.length; i++) {
      const [a, b] = [still[i - 1], still[i]];
      if (wraps(a) || wraps(b)) continue;
      const [up, low] = [edges(a), edges(b)];
      for (const e of low) {
        const off = up.map((u) =>
          Math.max(Math.abs(u.from - e.from), Math.abs(u.to - e.to)),
        );
        const least = Math.min(...off);
        if (least > 1 && least <= NEAR)
          found.push(
            `columns: ${e.by} ${Math.round(least)} px off ${up[off.indexOf(least)].by} above in ${where}`,
          );
      }
    }
    // a sheet's rows from edge to edge: its body's, or its foot's
    if (card !== sheet) continue;
    for (const r of rows) {
      const slide = slides(r.tiles[0].el, card);
      const body = r.tiles[0].el.closest(".k-sbody, .foot") ?? card;
      const cs = getComputedStyle(body);
      const b = body.getBoundingClientRect();
      const left = Math.min(...r.tiles.map((t) => t.r.left));
      let right = Math.max(...r.tiles.map((t) => t.r.right));
      // a row that goes on past its window ends with it
      if (slide && slide !== body)
        right = Math.min(right, slide.getBoundingClientRect().right);
      const offs = [
        ["starts", left - (b.left + px(cs.paddingLeft))],
        ["ends", b.right - px(cs.paddingRight) - right],
      ];
      for (const [end, off] of offs)
        if (Math.abs(off) > 1)
          found.push(
            `ends: the row of ${name(r.tiles[0].el)} ${end} ${Math.round(off)} px off the sheet's edge in ${where}`,
          );
    }
  }
  return found;
}

/**
 * The open sheet as the page a measure of `e2e/layout.ts` looks at (`measureConformity` takes the
 * page, and a sheet on <body> is not in it): the same rules, not one written twice. A sheet's head
 * is free of them: its title, and the minutes beside it, name what is under. No sheet: the page.
 */
export const onSheet = (measure) => `(() => {
  const real = globalThis.document;
  const sheet = [...real.querySelectorAll('.k-sheet[role="dialog"]')].at(-1);
  const document = !sheet ? real : {
    querySelector: (s) => (s === ".k-page" ? sheet : real.querySelector(s)),
    createRange: () => real.createRange(),
    createTreeWalker: (at, what) => real.createTreeWalker(at, what, (n) =>
      n.parentElement?.closest(".k-sh") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  };
  return (${measure})();
})()`;
