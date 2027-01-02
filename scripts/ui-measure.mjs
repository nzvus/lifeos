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
  // the card by its name too, so a finding says which box or section it is in
  const cardName = (el) => {
    const name =
      (el.matches(".k-row") ? el : el.closest(".k-box"))?.querySelector(".k-title") ??
      el.closest(".k-section, .k-block, .k-elenco")?.querySelector("h2, h3");
    const words = (name?.textContent ?? "").trim().slice(0, 24);
    return label(el) + (words ? ` «${words}»` : "");
  };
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
    // a shut row is one tile (VIS-40): its icon's square and its number's round ground are marks in it
    if (
      el.matches(".k-counts, .k-row.dense .k-box.bands:not(.is-open) > .k-top > .k-lead")
    )
      continue;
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
    // between what stands over a month and its days is the line of the weekdays' letters: no gap of
    // the two, nor one column (W-219 (7): the months, as tiles, over their grid)
    const overDays = (a, b) => !a.el.closest(".k-month") && !!b.el.closest(".k-month");
    const gaps = [];
    for (const a of tiles) {
      let near = null;
      for (const b of tiles) {
        if (b === a || b.r.top < a.r.top + a.r.height / 2) continue;
        if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) <= 8) continue;
        if (!near || b.r.top < near.r.top) near = b;
      }
      const g =
        near && !a.cut && !near.cut && !overDays(a, near)
          ? Math.round(near.r.top - a.r.bottom)
          : null;
      if (g !== null && g <= 24) gaps.push(g);
    }
    if (gaps.some((g) => g <= 0))
      siblings.push(`tiles touching (${Math.min(...gaps)} px) in ${cardName(card)}`);
    const kinds = [...new Set(gaps.filter((g) => g > 0))].sort((x, y) => x - y);
    if (kinds.length && kinds.at(-1) - kinds[0] > 1)
      siblings.push(`gaps ${kinds.join("/")} px in ${cardName(card)}`);
    const rows = new Map();
    for (const t of tiles) {
      // a value tile coloured by its own meaning (the score's number, VIS-113) is not a second
      // look beside neutral tiles (his «yc» on Q-261 (a), 3 Dec)
      if (t.el.classList.contains("k-voto-num")) continue;
      // nor a lit act or chip (`.on`): the one filled primary, chips ink when on (VIS-85) — its
      // state, not a second look (the box's «✓» lit beside «× 1» and the bin, W-120)
      if (t.el.classList.contains("on")) continue;
      // nor an exercise skipped, its stripes (`.off`): its state too, not a second look (W-273 (5))
      if (t.el.matches(".k-livechip.off")) continue;
      // nor the live key: its gradient is how far the wait has got, the one filled primary (VIS-85)
      if (t.el.classList.contains("k-clockkey")) continue;
      // nor a grown tile: one ground with its area below, flat as that is (PAT-13, `kinds.md` 9)
      if (t.el.classList.contains("k-grown")) continue;
      const k = Math.round(t.r.top) + "|" + Math.round(t.r.height / 4);
      if (!rows.has(k)) rows.set(k, new Set());
      rows
        .get(k)
        // the recipe (its gradients), not its tint or ring: a lit or picked tile is the same look
        .add((t.cs.backgroundImage.match(/[a-z-]+-gradient|url/g) ?? ["flat"]).join(","));
    }
    for (const looks of rows.values())
      if (looks.size > 1)
        siblings.push(`${looks.size} looks in one row of ${cardName(card)}`);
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
          // a row's number in its pill, in the head's own tile: no tile beside it (VIS-40, 1 Jan)
          !a.el.closest(".k-typed") &&
          !b.el.closest(".k-typed") &&
          side(a, b) &&
          Math.abs(a.r.height - b.r.height) > 1
        )
          heights.add([a.r.height, b.r.height].map(Math.round).sort().join("/"));
    if (heights.size)
      siblings.push(
        `heights ${[...heights].join(", ")} px in one row of ${cardName(card)}`,
      );
    // one under the other, nearly on one column: the same left edge and width
    // — not a tile of a row that slides: as wide as its words, it stands by chance over another's edge
    const slider = (el) => {
      for (let up = el.parentElement; up && up !== card; up = up.parentElement)
        if (
          up.scrollWidth > up.clientWidth + 1 &&
          /auto|scroll/.test(getComputedStyle(up).overflowX)
        )
          return up;
      return null;
    };
    const cols = new Set();
    const still = tiles.filter((t) => !slider(t.el));
    for (const a of still)
      for (const b of still) {
        if (a.cut || b.cut || b.r.top < a.r.bottom - 1 || b.r.top - a.r.bottom > 24)
          continue;
        if (overDays(a, b)) continue;
        const dl = Math.abs(a.r.left - b.r.left);
        const dr = Math.abs(a.r.right - b.r.right);
        if ((dl > 1 && dl <= 12 && dr <= 12) || (dl <= 1 && dr > 1 && dr <= 12))
          cols.add(Math.round(Math.max(dl, dr)));
      }
    if (cols.size)
      siblings.push(`column off ${[...cols].join("/")} px in ${cardName(card)}`);
    // empty space beside a piece that grew (RULES_LOG 11 Dec, W-169; W-107: «a tile fills its
    // row», VIS-111): a column of stacked tiles (one left and right edge) starting level with
    // a neighbour beside it ends more than 8 px above that neighbour's foot — the column keeps
    // its own height while the row grew. Two single tiles are the «heights» finding above;
    // the shorter column made of a grid's cells is left out (`.k-month`: 12 per page, all noise).
    // A tile of a row that slides is in no column with what stands under its row: a ricetta's «+»
    // is by chance as wide as the key below it (W-286 (2b)).
    const stacks = [];
    for (const t of tiles) {
      if (t.cut) continue;
      const row = slider(t.el);
      const s = stacks.find(
        (c) =>
          c.row === row &&
          Math.abs(c.left - t.r.left) <= 1 &&
          Math.abs(c.right - t.r.right) <= 1 &&
          t.r.top - c.bottom <= 24 &&
          t.r.top >= c.bottom - 1,
      );
      if (s) {
        s.bottom = t.r.bottom;
        s.n++;
      } else
        stacks.push({
          left: t.r.left,
          right: t.r.right,
          top: t.r.top,
          bottom: t.r.bottom,
          n: 1,
          el: t.el,
          row,
        });
    }
    for (const a of stacks)
      for (const b of stacks) {
        if (a === b || (a.n < 2 && b.n < 2) || Math.abs(a.top - b.top) > 2) continue;
        // a grid's cells keep its rows: a month ending on a Wednesday is its order, not a gap
        if (/grid/.test(getComputedStyle(a.el.parentElement).display)) continue;
        if (!(a.right <= b.left + 1 || b.right <= a.left + 1)) continue;
        const gap = Math.round(b.bottom - a.bottom);
        if (gap > 8)
          siblings.push(
            `empty space ${gap} px under ${label(a.el)} beside ${label(b.el)} in ${cardName(card)}`,
          );
      }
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

// One piece, one look (RULES_LOG 4 Dec, twice: the preps tiles reused in the food's box lost
// their fill and border to a box rule; on the meal they came with no fill and no score in their
// data): each piece of a sideways row (`.k-hrow > *`), as its look's marks — its height, border,
// whether it has a ground, the custom properties it is given (its fill, its score's colour) and
// the kit parts inside it (its score, its drawing). `round-lib` reads them in the `/kit` gallery
// once and compares every piece on a round's screen with the gallery's same piece.
export function piecesInPage() {
  const key = (el) =>
    (typeof el.className === "string" ? el.className : "")
      .split(/\s+/)
      .filter((c) => c.startsWith("k-"))
      .sort()
      .join(".");
  // like with like: the piece, its row, and whether a box's rows hold it (rule 07 gives a box's
  // rows their own look on purpose; a row of its own, as the preps's, keeps the piece's)
  const where = (el) =>
    key(el) +
    "|" +
    key(el.parentElement)
      .split(".")
      .filter((c) => c !== "k-hrow")
      .join(".") +
    (el.closest(".k-zones") ? "|box" : "") +
    // a pressed piece (a done tick, a prep on) against a pressed one
    (el.getAttribute("aria-pressed") === "true" ? "|on" : "");
  return [...document.querySelectorAll(".k-hrow > *")]
    .filter((el) => key(el) && el.getBoundingClientRect().height > 0)
    .map((el) => {
      const cs = getComputedStyle(el);
      const vars = [];
      for (let i = 0; i < el.style.length; i++)
        if (el.style[i].startsWith("--")) vars.push(el.style[i]);
      const kids = new Set();
      for (const k of el.querySelectorAll("*")) {
        const c = typeof k.className === "string" ? k.className.split(/\s+/)[0] : "";
        if (c.startsWith("k-")) kids.add(c);
      }
      return {
        key: where(el),
        text: (el.innerText || "").replace(/\s+/g, " ").trim().slice(0, 24),
        h: Math.round(el.getBoundingClientRect().height),
        bw: cs.borderTopWidth,
        ground: cs.backgroundImage !== "none" ? "image" : cs.backgroundColor,
        vars: vars.sort(),
        kids: [...kids].sort(),
      };
    });
}

/**
 * A screen's pieces against the gallery's (`piecesInPage` both): a piece the gallery has is
 * covered when one of its gallery looks has its height (± 1 px), its border, a ground of the same
 * kind, and no mark the screen's lacks; else one line, what it lacks. Node side, pure.
 */
export function piecesOff(screen, gallery) {
  const byKey = new Map();
  for (const g of gallery) byKey.set(g.key, [...(byKey.get(g.key) ?? []), g]);
  const pieceNames = new Set(gallery.map((g) => g.key.split("|")[0]));
  const kind = (g) =>
    g === "image" ? "image" : /rgba\(0, 0, 0, 0\)/.test(g) ? "none" : "colour";
  const out = [];
  for (const s of screen) {
    const looks = byKey.get(s.key);
    // a piece the gallery has nowhere is a new look (kit.md: every piece has an entry; RULES_LOG
    // 5 Dec, W-107: a round of new tiles passed silent, nothing to compare them with)
    if (!looks && !pieceNames.has(s.key.split("|")[0])) {
      out.push(`not in the gallery: .${s.key.split("|")[0]} «${s.text}»`);
      continue;
    }
    if (!looks) continue;
    const gaps = looks.map((g) => [
      ...(Math.abs(g.h - s.h) > 1 ? [`height ${s.h} (gallery ${g.h})`] : []),
      ...(g.bw !== s.bw ? [`border ${s.bw} (gallery ${g.bw})`] : []),
      ...(kind(g.ground) !== kind(s.ground)
        ? [`ground ${kind(s.ground)} (gallery ${kind(g.ground)})`]
        : []),
      ...g.vars.filter((v) => !s.vars.includes(v)).map((v) => `no ${v}`),
      ...g.kids.filter((k) => !s.kids.includes(k)).map((k) => `no .${k}`),
    ]);
    const best = gaps.reduce((a, b) => (b.length < a.length ? b : a));
    if (best.length > 0)
      out.push(
        `one piece, two looks: .${s.key.split("|")[0].split(".").pop()} «${s.text}» ${best.join(", ")}`,
      );
  }
  return [...new Set(out)];
}
