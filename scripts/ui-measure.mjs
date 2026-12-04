// The siblings measure of `ui-check` (tile gaps, looks and heights per row, a column's edges,
// an empty band in a tile), run in the page: `await page.evaluate(siblingsInPage, 24)`.
// One copy, used by `ui-check.mjs` on an address and by `round-lib.mjs` on each state a
// round photographs after its taps (RULES_LOG 4 Dec: the Q-319 tile 12 px off its 4 px
// neighbours, in a state no address reaches). Returns the findings, one line each.
export function siblingsInPage(bandPx = 24) {
  // Siblings (RULES_LOG 2 Dec, three times his «spaziate male»): inside a card (any box with a
  // surface of its own), its tiles — the nearest boxes with a surface — stacked one under the
  // other sit at one gap, never touching or overlapping; tiles side by side in a row, of one
  // height, share one look (background and shadow). Measured from the DOM, never by eye.
  // a surface is a background (a shadow alone, as a trail's ring, is not a tile)
  const surface = (cs) =>
    cs.backgroundImage !== "none" ||
    !/rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor);
  const label = (el) =>
    (typeof el.className === "string" ? el.className : "").trim().split(/\s+/)[0] ||
    el.tagName.toLowerCase();
  const siblings = [];
  const all = [...document.querySelectorAll("main *, .k-page *, .k-sheet *")].filter(
    (el) => !el.closest("svg, .k-chart, .k-sky, .k-glyph"),
  );
  // a tile is measured by what its scrollers let show (4 Dec: rows a box's panel hides below
  // its fold read as «touching» «Ripristina» under it); one they hide whole is not measured
  const clips = new Map();
  const clipOf = (el) => {
    const up = el.parentElement;
    if (!up || up === document.body) return null;
    if (clips.has(up)) return clips.get(up);
    let c = clipOf(up);
    const cs = getComputedStyle(up);
    if (cs.overflowX !== "visible" || cs.overflowY !== "visible") {
      const r = up.getBoundingClientRect();
      c = c
        ? {
            top: Math.max(c.top, r.top),
            bottom: Math.min(c.bottom, r.bottom),
            left: Math.max(c.left, r.left),
            right: Math.min(c.right, r.right),
          }
        : { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
    }
    clips.set(up, c);
    return c;
  };
  const shown = (el, r) => {
    const c = clipOf(el);
    if (!c) return r;
    const top = Math.max(r.top, c.top);
    const bottom = Math.min(r.bottom, c.bottom);
    const left = Math.max(r.left, c.left);
    const right = Math.min(r.right, c.right);
    return { top, bottom, left, right, width: right - left, height: bottom - top };
  };
  const isTile = new Map();
  for (const el of all) {
    const cs = getComputedStyle(el);
    if (cs.display === "none" || /absolute|fixed/.test(cs.position)) continue;
    const whole = el.getBoundingClientRect();
    if (!(whole.width > 24 && whole.height > 16 && surface(cs))) continue;
    const r = shown(el, whole);
    if (r.width <= 0 || r.height <= 0) continue;
    // cut by a scroller: it still stands between its neighbours, its own gaps are not judged
    const cut = r.height < whole.height - 1 || r.width < whole.width - 1;
    isTile.set(el, { cs, r, cut });
  }
  for (const [card] of isTile) {
    const tiles = [];
    for (const [el, t] of isTile) {
      if (el === card || !card.contains(el)) continue;
      let up = el.parentElement;
      while (up && up !== card && !isTile.has(up)) up = up.parentElement;
      if (up === card) tiles.push({ el, ...t });
    }
    if (tiles.length < 2) continue;
    const gaps = [];
    for (const a of tiles) {
      let near = null;
      for (const b of tiles) {
        if (b === a || b.r.top < a.r.top + a.r.height / 2) continue;
        if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) <= 8) continue;
        if (!near || b.r.top < near.r.top) near = b;
      }
      const g = near && !a.cut && !near.cut ? Math.round(near.r.top - a.r.bottom) : null;
      if (g !== null && g <= 24) gaps.push(g);
    }
    if (gaps.some((g) => g <= 0))
      siblings.push(`tiles touching (${Math.min(...gaps)} px) in ${label(card)}`);
    const kinds = [...new Set(gaps.filter((g) => g > 0))].sort((x, y) => x - y);
    if (kinds.length && kinds.at(-1) - kinds[0] > 1)
      siblings.push(`gaps ${kinds.join("/")} px in ${label(card)}`);
    const rows = new Map();
    for (const t of tiles) {
      // a value tile coloured by its own meaning (the voto's number, VIS-113) is not a second
      // look beside neutral tiles (his «yc» on Q-261 (a), 3 Dec)
      if (t.el.classList.contains("k-voto-num")) continue;
      const k = Math.round(t.r.top) + "|" + Math.round(t.r.height / 4);
      if (!rows.has(k)) rows.set(k, new Set());
      rows
        .get(k)
        // the recipe (its gradients), not its tint or ring: a lit or picked tile is the same look
        .add((t.cs.backgroundImage.match(/[a-z-]+-gradient|url/g) ?? ["flat"]).join(","));
    }
    for (const looks of rows.values())
      if (looks.size > 1)
        siblings.push(`${looks.size} looks in one row of ${label(card)}`);
    // side by side (tops within 2 px, not overlapping): one height (RULES_LOG 2 Dec, ChartHead)
    const side = (a, b) =>
      Math.abs(a.r.top - b.r.top) <= 2 &&
      (a.r.right <= b.r.left + 1 || b.r.right <= a.r.left + 1);
    const heights = new Set();
    for (const a of tiles)
      for (const b of tiles)
        if (
          a !== b &&
          !a.cut &&
          !b.cut &&
          side(a, b) &&
          Math.abs(a.r.height - b.r.height) > 1
        )
          heights.add([a.r.height, b.r.height].map(Math.round).sort().join("/"));
    if (heights.size)
      siblings.push(`heights ${[...heights].join(", ")} px in one row of ${label(card)}`);
    // one under the other, nearly on one column: the same left edge and width
    const cols = new Set();
    for (const a of tiles)
      for (const b of tiles) {
        if (a.cut || b.cut || b.r.top < a.r.bottom - 1 || b.r.top - a.r.bottom > 24)
          continue;
        const dl = Math.abs(a.r.left - b.r.left);
        const dr = Math.abs(a.r.right - b.r.right);
        if ((dl > 1 && dl <= 12 && dr <= 12) || (dl <= 1 && dr > 1 && dr <= 12))
          cols.add(Math.round(Math.max(dl, dr)));
      }
    if (cols.size)
      siblings.push(`column off ${[...cols].join("/")} px in ${label(card)}`);
  }
  // an empty band in a tile that holds an instrument or several facts («troppi spazi inutili»,
  // 1 Dec; ChartHead, 2 Dec): its content box sampled every 4 px; a band is a run of rows
  // with nothing drawn — a text line, an svg, image or canvas, or an inner tile.
  // Controls (buttons, links, chips) and one-word tiles are not instruments: skipped.
  for (const [el, t] of isTile) {
    if (t.cut || el.matches("button, a, label, [role=button], .k-chip, .k-btn")) continue;
    const cs = t.cs;
    const x0 = t.r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth);
    const x1 = t.r.right - parseFloat(cs.paddingRight) - parseFloat(cs.borderRightWidth);
    const y0 = t.r.top + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth);
    const y1 =
      t.r.bottom - parseFloat(cs.paddingBottom) - parseFloat(cs.borderBottomWidth);
    if (x1 - x0 < 96 || y1 - y0 < 40) continue;
    const drawn = [];
    const walk = document.createTreeWalker(
      el,
      NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
    );
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (n.nodeType === 3) {
        if (!n.textContent.trim() || n.parentElement.closest("svg")) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        drawn.push(...range.getClientRects());
      } else if (/^(svg|img|canvas|video|input)$/i.test(n.tagName) || isTile.has(n))
        drawn.push(n.getBoundingClientRect());
    }
    if (drawn.length < 2) continue;
    // a hole: an empty run with something drawn on both sides (a short row's
    // empty end, or a box's gap between its lines, is not one)
    const band = (lo, hi, on) => {
      let run = 0;
      let best = 0;
      let seen = false;
      for (let v = lo + 2; v < hi; v += 4) {
        if (!drawn.some(on(v))) run += 4;
        else {
          if (seen) best = Math.max(best, run);
          seen = true;
          run = 0;
        }
      }
      return best;
    };
    const rows = band(y0, y1, (y) => (d) => y >= d.top && y <= d.bottom);
    const size = `${label(el)} ${Math.round(t.r.width)}×${Math.round(t.r.height)}`;
    if (rows >= bandPx) siblings.push(`empty band ${rows} px tall in ${size}`);
  }
  return siblings;
}
