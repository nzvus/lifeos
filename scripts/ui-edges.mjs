// What a tile's look says against what it is (fleet features/design.md, «The language», the user's
// yes of 1 January 2027; VIS-40, VIS-85): a thin edge = press me, a fact its ground alone; the
// accent's ground with its edge = chosen; a little of its own colour = it has happened. Read on the
// page itself, never from the code: `page.evaluate(edgesInPage)`, one record a thing, its breach in
// `bad` ("" when it says what it is). Used by `ui-check.mjs --edges` and by `e2e/layout.spec.ts`.
export function edgesInPage() {
  const PRESS =
    "button, a[href], [role=button], [role=tab], [role=switch], [role=option], [role=radio], [role=checkbox], [role=menuitem], input:not([type=hidden]), select, textarea, summary";
  // a surface that holds tiles and is none: its edge, where it has one, is not a tile's
  const CARD =
    "main, .k-page, .k-section, .k-block, .k-elenco, .k-dh, .k-sheet, .k-box.is-open, .k-wx, body, html";
  // the page's own frame, and an instrument's own marks (a chart, the days, the hours): not tiles
  const FRAME = ".k-nav, .k-ph, .k-toastbar, .k-backdrop, nextjs-portal";
  const MARKS =
    "svg, .k-week, .k-month, .k-monthtile, .k-timerow, .k-rail, .k-chart, .k-sky";

  const ctx = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  const read = new Map();
  /** Any CSS colour as [r, g, b, a], 0 to 1. */
  const rgba = (c) => {
    if (read.has(c)) return read.get(c);
    let m = /^color\(srgb ([-\d.e]+) ([-\d.e]+) ([-\d.e]+)(?: \/ ([\d.e-]+))?\)$/.exec(c);
    let v = m && [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
    if (
      !v &&
      (m = /^rgba?\(([\d.]+),? ([\d.]+),? ([\d.]+)(?:,? ?\/? ?([\d.]+))?\)$/.exec(c))
    )
      v = [m[1] / 255, m[2] / 255, m[3] / 255, m[4] === undefined ? 1 : +m[4]];
    if (!v) {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = "#000";
      ctx.fillStyle = c;
      ctx.fillRect(0, 0, 1, 1);
      v = [...ctx.getImageData(0, 0, 1, 1).data].map((x) => x / 255);
    }
    read.set(c, v);
    return v;
  };
  const token = (n) => {
    const s = document.createElement("i");
    s.style.color = `var(${n})`;
    document.body.append(s);
    const v = rgba(getComputedStyle(s).color);
    s.remove();
    return v;
  };
  const [INK, HERB, WARN, RED, PAPER] = [
    "--ink",
    "--herb",
    "--warn",
    "--tomato",
    "--paper",
  ].map(token);
  /** The chosen ground drawn opaque: the accent at 20 % over the page's own paper. */
  const CHOSEN = HERB.map((v, i) => v * 0.2 + PAPER[i] * 0.8);
  const near = (a, b) => Math.max(...[0, 1, 2].map((i) => Math.abs(a[i] - b[i]))) < 0.045;
  /** Whose colour it is, over what it lies on: nothing, ink (a grey), the accent, careful, alert, its own. */
  const kind = (c) => {
    if (c[3] < 0.02) return "none";
    if (near(c, HERB)) return "accent";
    if (
      c[3] > 0.95 &&
      Math.max(...[0, 1, 2].map((i) => Math.abs(c[i] - CHOSEN[i]))) < 0.012
    )
      return "chosen";
    if (near(c, WARN)) return "careful";
    if (near(c, RED)) return "alert";
    if (near(c, INK)) return c[3] > 0.6 ? "ink" : "plain";
    const spread = Math.max(c[0], c[1], c[2]) - Math.min(c[0], c[1], c[2]);
    if (spread < 0.07) return "plain";
    return "own";
  };
  const shown = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    for (let s = e; s && s !== document.body; s = s.parentElement)
      if (+getComputedStyle(s).opacity < 0.03) return false;
    const cs = getComputedStyle(e);
    return cs.visibility !== "hidden" && cs.display !== "none";
  };
  const EDGE_MIN = 0.06; // an edge fainter than half of the language's 13 % is not seen
  /** The line round it: a border on all four sides, an inset ring, an outline; its own, or drawn. */
  const ringOf = (e, pseudo) => {
    const cs = getComputedStyle(e, pseudo);
    if (pseudo) {
      if (cs.content === "none" || cs.position !== "absolute") return null;
      if (cs.display === "none" || +cs.opacity < 0.03) return null;
      // a mark in its corner, a strip at its foot: no ring round it
      const r = e.getBoundingClientRect();
      if (parseFloat(cs.width) < r.width * 0.8 || parseFloat(cs.height) < r.height * 0.6)
        return null;
    }
    const sides = ["Top", "Right", "Bottom", "Left"];
    if (
      sides.every(
        (s) =>
          cs[`border${s}Style`] !== "none" && parseFloat(cs[`border${s}Width`]) >= 0.5,
      )
    ) {
      const c = rgba(cs.borderTopColor);
      if (c[3] >= EDGE_MIN) return c;
    }
    for (const part of cs.boxShadow.split(/,(?![^(]*\))/)) {
      const m = /^\s*(.*?)\s*0px 0px 0px ([\d.]+)px(?: inset)?\s*$/.exec(part);
      if (m && +m[2] >= 0.5 && +m[2] <= 3) {
        const c = rgba(m[1]);
        if (c[3] >= EDGE_MIN) return c;
      }
    }
    if (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 0.5) {
      const c = rgba(cs.outlineColor);
      if (c[3] >= EDGE_MIN) return c;
    }
    return null;
  };
  const ring = (e) => ringOf(e) ?? ringOf(e, "::before") ?? ringOf(e, "::after");
  const groundOf = (e) => {
    const cs = getComputedStyle(e);
    const c = rgba(cs.backgroundColor);
    if (c[3] >= 0.02) return c;
    // a gradient's first colour stands for it: a level drawn as a fill, a hatch
    const g = /(?:color\(srgb[^)]*\)|rgba?\([^)]*\)|oklab\([^)]*\))/.exec(
      cs.backgroundImage,
    );
    return g ? rgba(g[0]) : c;
  };
  const painted = (e) => groundOf(e)[3] >= 0.02 || ring(e) !== null;

  /** What a finger can do here, by the page's own word: its tag, its role, React's own handlers. */
  const propsOf = (e) => {
    const k = Object.keys(e).find((x) => x.startsWith("__reactProps$"));
    return k ? e[k] : {};
  };
  const off = (e) => e.disabled || e.getAttribute("aria-disabled") === "true";
  const handler = (e) => {
    const p = propsOf(e);
    return !!(p.onClick || p.onPointerDown || e.onclick);
  };
  const roots = [...document.querySelectorAll(".k-sheet")].filter(shown);
  if (!roots.length)
    roots.push(
      ...[
        document.querySelector(".k-page"),
        ...document.querySelectorAll(".k-dock"),
      ].filter(Boolean),
    );
  const all = roots.flatMap((r) => [...r.querySelectorAll("*")]);
  const skip = (e) => e.closest(FRAME) || e.closest(MARKS) || e.closest(".k-sr");
  const things = all.filter(
    (e) =>
      !skip(e) &&
      (e.matches(PRESS)
        ? !e.parentElement.closest(PRESS)
        : handler(e) &&
          !e.matches(CARD) &&
          !e.querySelector(PRESS) &&
          !e.closest(PRESS)) &&
      shown(e),
  );
  const pressed = new Set(things);
  /** − 80 + is one thing, and so is a field and the number under it. */
  const many = new Map();
  const count = (e) => {
    if (!many.has(e)) {
      const own = things.filter((t) => e.contains(t));
      const step = own.filter((t) => /^[−+]$/.test(t.textContent.trim())).length;
      const fields = own.filter((t) => t.matches("input.k-misin")).length;
      // a shut row, or an open one's head, and its own number in its pill are one thing (VIS-40)
      const typed = own.filter(
        (t) => t.closest(".k-typed") && e.querySelector("button.k-head"),
      ).length;
      many.set(e, own.length - step - fields - typed);
    }
    return many.get(e);
  };
  const clean = (s) => s.replace(/\s+/g, " ").trim().replace(/\d+/g, "#").slice(0, 28);
  const name = (e) =>
    e.tagName.toLowerCase() +
    [...e.classList]
      .slice(0, 3)
      .map((c) => "." + c)
      .join("");
  const where = (e) =>
    clean(
      e.closest(".k-box")?.querySelector(".k-title")?.textContent ??
        e.closest(".k-section, .k-block, .k-elenco, .k-sheet")?.querySelector("h2, h3")
          ?.textContent ??
        "",
    );
  const words = (e) =>
    clean(e.getAttribute("aria-label") ?? e.innerText ?? e.value ?? "");

  /** Its tile: itself, else the nearest shape round it that holds no other thing, else one in it. */
  const tileOf = (e) => {
    for (let s = e; s && !s.matches(CARD); s = s.parentElement) {
      if (s !== e && count(s) > 1) break;
      if (painted(s)) return s;
    }
    const r = e.getBoundingClientRect();
    return (
      [...e.querySelectorAll("*")].find((x) => {
        const q = x.getBoundingClientRect();
        return shown(x) && !x.closest("svg") && painted(x) && q.width > r.width * 0.5;
      }) ?? null
    );
  };
  /** Its edge: on the tile, on the thing, or on the pill in it that is typed. */
  const edgeOf = (e, tile) => {
    for (let s = e; s; s = s.parentElement) {
      const c = ring(s);
      if (c) return c;
      if (!tile || s === tile || !tile.contains(s)) break;
    }
    // a tile drawn inside the thing: its own line, before what it holds
    const inner = tile && !tile.contains(e) ? ring(tile) : null;
    if (inner) return inner;
    for (const x of (tile ?? e).querySelectorAll("*")) {
      if (x.closest("svg") || !shown(x)) continue;
      const q = x.getBoundingClientRect();
      if (q.height >= 16 && q.width >= 16) {
        const c = ring(x);
        if (c) return c;
      }
    }
    return null;
  };
  const isOn = (e) =>
    ["aria-pressed", "aria-selected", "aria-checked"].some(
      (a) => e.getAttribute(a) === "true",
    ) ||
    (e.hasAttribute("aria-current") && e.getAttribute("aria-current") !== "false") ||
    e.matches(".on, .picked, :checked");
  // not chosen, in sight: the page's band, `.on` once scrolled to
  const picked = (t) => t.matches(".on, .picked") && !t.matches(".k-band");

  const out = [];
  const tiles = new Set();
  for (const e of things) {
    const tile = tileOf(e);
    if (tile) tiles.add(tile);
    const edge = edgeOf(e, tile);
    const ground = tile ? groundOf(tile) : [0, 0, 0, 0];
    const on = isOn(e) || (tile ? picked(tile) : false);
    // grown, it runs down into its part and has no edge of its own (PAT-13)
    const joined = !!e.closest(".k-grown");
    const grown = joined || e.getAttribute("aria-expanded") === "true";
    const field = e.matches("input, select, textarea");
    const r = {
      is: off(e)
        ? "off"
        : joined
          ? "grown"
          : on
            ? "chosen"
            : grown
              ? "grown"
              : field
                ? "field"
                : "press",
      what: name(e),
      tile: tile ? name(tile) : "",
      words: words(e) || words(tile ?? e),
      where: where(e),
      edge: edge ? kind(edge) : "none",
      ground: kind(ground),
      alpha: Math.round(ground[3] * 100),
      opens: e.hasAttribute("aria-expanded"),
      bad: "",
    };
    if (r.is === "press" && !tile) r.bad = "press, no tile";
    else if (r.is === "press" && !edge) r.bad = "press, no edge";
    if (r.is === "chosen") {
      // a brand, a pack or a ricetta on: the chosen strength of its own colour (VIS-40, «The row open»)
      const kin = !!tile?.matches(".k-variant, .k-kin") && edge && r.edge !== "ink";
      if (!tile) r.bad = "chosen, no tile";
      else if (kin) r.bad = "";
      else if (!["accent", "chosen"].includes(r.ground) || r.edge !== "accent")
        r.bad = `chosen, ground ${r.ground}, edge ${r.edge}`;
      else if (r.ground === "accent" && r.alpha > 30) r.bad = "chosen, the accent full";
    }
    if (r.is === "press" && !r.bad && r.ground === "accent")
      r.bad = r.alpha > 30 ? "the accent full, not chosen" : "the accent, not chosen";
    out.push(r);
  }

  // facts: what holds words or a sign on its own ground and cannot be pressed
  const facts = new Set();
  for (const root of roots) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement;
      if (!el || !n.textContent.trim() || skip(el) || !shown(el)) continue;
      if (el.closest(PRESS) || el.closest("label")) continue;
      let s = el;
      while (s && !s.matches(CARD) && !painted(s)) s = s.parentElement;
      if (!s || s.matches(CARD) || tiles.has(s) || pressed.has(s)) continue;
      if ([...tiles].some((t) => t.contains(s))) continue;
      if (count(s) > 0) continue; // a group's own words
      facts.add(s);
    }
  }
  for (const s of facts) {
    const edge = ring(s);
    const ground = groundOf(s);
    const r = {
      is: "fact",
      what: name(s),
      tile: name(s),
      words: words(s),
      where: where(s),
      edge: edge ? kind(edge) : "none",
      ground: kind(ground),
      alpha: Math.round(ground[3] * 100),
      opens: false,
      bad: "",
    };
    // what asks to be looked at, or warns, has its own edge: no press (the language, «Amber», «Red»)
    // the ring of a planned hour is that day's own mark (design.md, «Where a surface leaves the drawing»)
    const hour = s.matches(".k-timehour.planned, .k-timehour.running");
    if (edge && !hour && !["careful", "alert"].includes(r.edge)) r.bad = "fact, an edge";
    else if (r.ground === "accent") r.bad = "fact, the accent";
    out.push(r);
  }
  return out;
}
