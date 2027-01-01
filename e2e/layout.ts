/**
 * The page's rhythm, measured in the browser (VIS-04, PAT-01; his 14 Nov: «il padding è fatto
 * male… alcune cose hanno i contorni altre no… non esistono tool appositi?»). Runs inside
 * `page.evaluate`: no imports. Used by `layout.spec.ts` (CI) and by hand on the dev server.
 *
 * - gaps: two cards or blocks in a row are `--sp-3` apart, never 0, never a second value;
 * - frames: no card, block or weather card draws a line round itself (colour separates);
 * - stuck: at the page's end, ⊕, the dock and the bar never cover one another, and the dock
 *   sits on the bar (it floated 80 px over it, ⊕ on top of it);
 * - loose: words lying on the page outside any card or header («scritte a caso», 14 Nov);
 * - out: something that sticks out of its card's right edge.
 */
export function measureLayout() {
  const main = document.querySelector("main.k-page");
  if (!main) return { gaps: [], frames: [], stuck: [], loose: [], out: [], want: 0 };
  const want = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--sp-3"),
  );
  const name = (e: Element) =>
    e.tagName.toLowerCase() +
    "." +
    [...e.classList].slice(0, 2).join(".") +
    (e.getAttribute("aria-label") ? "[" + e.getAttribute("aria-label") + "]" : "");
  const shown = (e: Element) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return r.height > 0 && cs.display !== "none" && cs.visibility !== "hidden";
  };
  const gaps: string[] = [];
  let prev: Element | null = null;
  for (const e of [...main.children].filter(shown)) {
    const card = e.matches(".k-block, .k-section, .k-elenco");
    if (card && prev) {
      const g = Math.round(
        e.getBoundingClientRect().top - prev.getBoundingClientRect().bottom,
      );
      if (g !== want) gaps.push(`${name(prev)} → ${name(e)}: ${g} px (want ${want})`);
    }
    prev = card ? e : null;
  }
  const frames = [
    ...main.querySelectorAll(
      ":scope > .k-section, :scope > .k-block, :scope > .k-elenco, .k-wx, .k-page > .k-section .k-section",
    ),
  ]
    .filter(shown)
    .filter((e) => {
      const cs = getComputedStyle(e);
      return ["Top", "Right", "Bottom", "Left"].some(
        (s) =>
          parseFloat(cs.getPropertyValue("border-" + s.toLowerCase() + "-width")) > 0,
      );
    })
    .map(name);
  // The page's own pieces: cards, blocks, the header and its chips, the backdrop, the dock, a
  // sheet's foot. Anything else straight in the page is loose.
  const PIECES =
    ".k-block, .k-section, .k-elenco, .k-actions, .k-ph, .k-areafilter, .k-backdrop, .k-dock, .k-toastbar, .k-nav, .k-pagefoot, .k-formfoot, .k-composer, .k-dn, .k-sheet, script, style, template";
  const loose = [...main.children]
    .filter(shown)
    .filter((e) => !e.matches(PIECES) && (e.textContent ?? "").trim() !== "")
    .map((e) => name(e) + " «" + (e.textContent ?? "").trim().slice(0, 40) + "»");
  const out: string[] = [];
  for (const card of main.querySelectorAll(
    ":scope > .k-section, :scope > .k-block, :scope > .k-elenco",
  )) {
    const cb = card.getBoundingClientRect();
    if (!cb.width || getComputedStyle(card).overflowX !== "visible") continue;
    for (const el of card.querySelectorAll(
      "button, a, input, select, .k-num, .k-pill, .k-chip, p, h2, h3",
    )) {
      if (
        el.closest(
          ".k-chips, .k-swipe, .k-scroll, [data-scroll], .k-week, .k-dn, .k-art, .k-part",
        )
      )
        continue;
      const e = el.getBoundingClientRect();
      if (e.width && shown(el) && e.right > cb.right + 1)
        out.push(
          name(el) +
            " «" +
            (el.textContent ?? "").trim().slice(0, 24) +
            "» +" +
            Math.round(e.right - cb.right) +
            " px in " +
            name(card),
        );
    }
  }
  window.scrollTo(0, document.documentElement.scrollHeight);
  const stuck: string[] = [];
  const floats = [".k-fab", ".k-dock", ".k-nav", ".k-pagefoot", ".k-formfoot"]
    .flatMap((s) => [...document.querySelectorAll(s)])
    .filter(shown);
  for (let i = 0; i < floats.length; i++)
    for (let j = i + 1; j < floats.length; j++) {
      const a = floats[i]!.getBoundingClientRect();
      const b = floats[j]!.getBoundingClientRect();
      const x = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (x > 1 && y > 1) stuck.push(`${name(floats[i]!)} covers ${name(floats[j]!)}`);
    }
  const dock = document.querySelector(".k-dock");
  const nav = document.querySelector(".k-nav");
  if (dock && nav && shown(dock)) {
    const hole = Math.round(
      nav.getBoundingClientRect().top - dock.getBoundingClientRect().bottom,
    );
    if (Math.abs(hole) > 1)
      stuck.push(`the dock is ${hole} px off the bar at the page's end`);
  }
  return { gaps, frames, stuck, loose, out: out.slice(0, 10), want };
}

/**
 * heads: in every Box head, the title, the number, the score and the action sit on one centre
 * line (VIS-40; his 15 Nov «non vedi che i numeri rispetto alle intestazioni e i bottoni sono
 * sfalsati?» — baseline alignment had left them 2–9 px apart). A part more than 16 px away is on
 * a line of its own (a narrow row's value wrapped under the name) and is not compared.
 */
export function measureHeads() {
  const centre = (el: Element | null): number | null => {
    if (!el || !(el as HTMLElement).offsetParent) return null;
    let q = el.getBoundingClientRect();
    if (!el.matches("button, .k-btn, .k-vsky")) {
      const t = [el, ...el.querySelectorAll("*")].find((x) =>
        [...x.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim()),
      );
      if (t) {
        const r = document.createRange();
        r.selectNodeContents(t);
        // a name cut at its second line: what shows
        const all = r.getBoundingClientRect();
        const box = t.getBoundingClientRect();
        q =
          all.bottom > box.bottom + 1 && getComputedStyle(t).overflowY === "hidden"
            ? box
            : all;
      }
    }
    return q.height > 0 ? q.top + q.height / 2 : null;
  };
  const off: string[] = [];
  let seen = 0;
  for (const box of document.querySelectorAll(".k-box")) {
    const top = box.querySelector(":scope > .k-top");
    const line = top?.querySelector(":scope > .k-line");
    if (!top || !line) continue;
    seen++;
    const title = centre(line.querySelector(".k-title"));
    if (title === null) continue;
    const parts = [".k-hright .k-num", ".k-vsky", ".k-vh .n b", ".k-trail .k-btn"]
      .map((s) => [s, centre(line.querySelector(s))] as const)
      .filter((p): p is readonly [string, number] => p[1] !== null)
      .filter(([, y]) => Math.abs(y - title) <= 16);
    // nothing drawn over the title: the next part starts after the title's last letter
    const tEl = line.querySelector(".k-title");
    const right = line.querySelector(".k-hright");
    if (tEl && right) {
      const r = document.createRange();
      r.selectNodeContents(tEl);
      const text = r.getBoundingClientRect();
      // a title cut with «…» ends at its own box, not at its full text
      const t = {
        top: text.top,
        bottom: text.bottom,
        right: Math.min(text.right, tEl.getBoundingClientRect().right),
      };
      const h = right.getBoundingClientRect();
      const sameLine = h.top < t.bottom && h.bottom > t.top;
      if (sameLine && h.left < t.right - 1)
        off.push(
          `«${tEl.textContent?.slice(0, 20)}»: covered by its score/number by ${Math.round(t.right - h.left)} px`,
        );
    }
    for (const [s, y] of parts)
      if (Math.abs(y - title) > 1.5)
        off.push(
          `«${line.querySelector(".k-title")?.textContent?.slice(0, 20)}»: ${s} ${Math.round((y - title) * 10) / 10} px off the title`,
        );
    // the icon: on the title's line, shut and open, so it never moves when the box opens
    // (his 19 Nov «le icone in alto a sinistra è meglio che stiano ferme»)
    const icon = top.querySelector(":scope > .k-lead .k-glyph");
    const g = icon?.getBoundingClientRect();
    if (g && g.height > 0) {
      const y = g.top + g.height / 2;
      // over the line at a shut row's foot the words stand 2 px higher, the icon in its middle (VIS-40)
      const foot = top.querySelector(":scope > :is(.k-level, .k-lvstrip)");
      const want = title + (foot ? 2 : 0);
      if (Math.abs(y - want) > 1.5)
        off.push(
          `«${tEl?.textContent?.slice(0, 20)}»: its icon ${Math.round((y - want) * 10) / 10} px off the centre`,
        );
    }
  }
  // a page with boxes but none measured means the markup moved under this check
  if (seen === 0 && document.querySelector(".k-box .k-title"))
    off.push("no Box head was measured: the selectors no longer match the kit");
  return off.slice(0, 10);
}

/**
 * A Box's lines (his 19 Nov: «problemi di spaziature, padding, simmetrie… come la scheda
 * dell'acqua»; measured 8 · 11 · 0 · 23 px on four boxes): every line under the head starts
 * `--sp-2` below the one above; lines side by side (a bar beside its actions) count as one.
 * Also a head that wrapped while its title had room left (the water's, 19 Nov).
 */
export function measureBoxLines() {
  const want = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue("--sp-2"),
  );
  const off: string[] = [];
  // every line of the box, whatever its class: its children in the flow, and the lines of
  // the block that opens (`.k-more`), never the drawing
  const linesOf = (box: Element) =>
    [...box.children].flatMap((c) =>
      c.matches(".k-more") ? [...c.querySelectorAll(":scope > div > *")] : [c],
    );
  for (const box of document.querySelectorAll(".k-box")) {
    const title =
      box.querySelector(".k-title")?.textContent?.slice(0, 20) ?? box.className;
    const lines = linesOf(box)
      .filter((e) => {
        const cs = getComputedStyle(e);
        return (
          cs.display !== "none" && cs.position !== "absolute" && cs.position !== "fixed"
        );
      })
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.height > 0)
      .sort((a, b) => a.top - b.top);
    let bottom: number | null = null;
    for (const r of lines) {
      if (bottom !== null && r.top >= bottom - 0.5) {
        const g = Math.round((r.top - bottom) * 10) / 10;
        // a banded box is a grid of tiles (PAT-105): its bands touch, the gap is inside each band
        const w = box.matches(".bands") ? 0 : want;
        if (Math.abs(g - w) > 1) off.push(`«${title}»: lines ${g} px apart (want ${w})`);
      }
      bottom = bottom === null ? r.bottom : Math.max(bottom, r.bottom);
    }
    const lead = box.querySelector(":scope > .k-top .k-hlead");
    const right = box.querySelector(":scope > .k-top .k-hright");
    const t = box.querySelector(":scope > .k-top .k-title");
    if (lead && right && t) {
      const a = lead.getBoundingClientRect();
      const b = right.getBoundingClientRect();
      const short = (t as HTMLElement).scrollWidth <= (t as HTMLElement).clientWidth;
      const head = box.querySelector(":scope > .k-top .k-head")!.getBoundingClientRect();
      const room = head.right - a.left - (t as HTMLElement).scrollWidth - 8 - b.width;
      if (b.top >= a.bottom - 4 && short && room > 0)
        off.push(`«${title}»: head wrapped with ${Math.round(room)} px left on its line`);
    }
  }
  return off.slice(0, 10);
}

/**
 * The five rules his 27 Nov photos break (Q-62 (a), `deprecated-study.md` §4; W-04 «regole
 * ferree»), each measured on the page, one line per case. «The same fact twice» cannot be
 * measured: it stays in the critic pass (design.md rule 6). Digits read «#», so a case keeps its
 * name from one day to the next (the baseline in `conformity-baseline.json`).
 *
 * - text (VIS-111): words whose nearest own surface is a card, a box or the page, not a tile: a
 *   Box's own name and value too (his 23 Dec, the smartband's row); a shut row is one tile (VIS-40);
 * - group (P-129): words whose nearest surface stands round two things to press or more: a group's
 *   ground is not their tile;
 * - lines (VIS-111): three lines of text in one tile;
 * - inner: a painted button inside a painted tile of a box's head;
 * - art: words over the box's drawing, where their tile is see-through, or over their icon;
 * - heads: a row whose head is not its section's: icon, name in a tile, where the name starts;
 * - end (VIS-110): a «+ …» / «Nuovo …» action below a list's last row;
 * - row (W-12): a row of tiles narrower than its parent, one that leaves room at its end, or
 *   one whose tiles stand at uneven gaps;
 * - scroll (VIS-06, VIS-63): a scrollbar on touch, or ‹ › arrows to page through time;
 * - out (overflow per box): words past their box's or tile's edge, where nothing scrolls.
 */
export function measureConformity() {
  // a form's page is a `form.k-page`; a voce's editor is a sheet with no page under it
  const main = document.querySelector(".k-page") ?? document.querySelector(".k-sheet");
  const res = {
    text: [] as string[],
    group: [] as string[],
    lines: [] as string[],
    inner: [] as string[],
    art: [] as string[],
    heads: [] as string[],
    end: [] as string[],
    row: [] as string[],
    scroll: [] as string[],
    out: [] as string[],
  };
  if (!main) return res;
  // digits, months and weekdays change with the date: a case keeps its name from day to day
  const clean = (s: string) =>
    s
      .replace(/\s+/g, " ")
      .trim()
      .replace(/\d+/g, "#")
      .replace(
        /# (gen|feb|mar|apr|mag|giu|lug|ago|set|ott|nov|dic)[a-z]*\.?/gi,
        "# ‹mese›",
      )
      .replace(
        /\b(gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre)\b/gi,
        "‹mese›",
      )
      .replace(/(lune|marte|mercole|giove|vener)dì|sabato|domenica/gi, "‹giorno›")
      .slice(0, 32);
  const name = (e: Element) =>
    e.tagName.toLowerCase() +
    [...e.classList]
      .slice(0, 2)
      .map((c) => "." + c)
      .join("");
  // the name of the box, «Il giorno» or the section it sits in
  const where = (e: Element) => {
    const t =
      e.closest(".k-box")?.querySelector(".k-title")?.textContent ??
      (e.closest(".k-dh, .k-dh-level")
        ? "Il giorno"
        : e.closest(".k-section, .k-block, .k-elenco")?.querySelector("h2, h3")
            ?.textContent);
    return t ? " in «" + clean(t) + "»" : "";
  };
  const shown = (e: Element) => {
    const r = e.getBoundingClientRect();
    const cs = getComputedStyle(e);
    return (
      r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none"
    );
  };
  const painted = (e: Element) => {
    const cs = getComputedStyle(e);
    const bg = cs.backgroundColor;
    const hasBg = !/rgba\(.*,\s*0\)$/.test(bg) && bg !== "transparent";
    const hasBorder = ["top", "right", "bottom", "left"].some(
      (s) =>
        parseFloat(cs.getPropertyValue(`border-${s}-width`)) > 0 &&
        cs.getPropertyValue(`border-${s}-style`) !== "none",
    );
    // the planned's tile (VIS-22): outlined dashed, no fill — a tile all the same
    const hasOutline = cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0;
    return hasBg || hasBorder || hasOutline || cs.backgroundImage !== "none";
  };
  // a shape round two things to press or more is a group (P-129): it is no one's tile. A thing
  // inside a thing to press is the same thing
  const PRESS =
    "button, a[href], [role=button], [role=tab], [role=switch], input, select, textarea, summary";
  // a number and its − and + are one thing (PAT-61, PAT-99: its tile's own ends)
  const signs = (e: Element) =>
    [...e.children].map((c) => c.matches(PRESS) && c.textContent!.trim());
  const thing = (p: Element, within: Element) => {
    // the field laid over a number while it is typed is that number (`value-edit.tsx`)
    if (p.matches("input.k-misin")) {
      const f = p.getBoundingClientRect();
      const mid = (f.top + f.bottom) / 2;
      const under = [...p.parentElement!.children].find((c) => {
        const r = c.getBoundingClientRect();
        const over = r.top <= mid && mid <= r.bottom;
        return c.matches("button") && over && r.left < f.right && f.left < r.right;
      });
      if (under) return under;
    }
    for (let up = p.parentElement; up && within.contains(up); up = up.parentElement)
      if (signs(up).includes("−") && signs(up).includes("+")) return up;
    return p;
  };
  // a shut row is one tile, its box (VIS-40, 1 Jan): its words stand on it
  const ROW = ".k-row.dense .k-box.bands:not(.is-open)";
  const held = new Map<Element, boolean>();
  const group = (e: Element) => {
    // a shut row and its key («Togli») are one thing, the row's (VIS-40)
    if (e.closest(PRESS) || e.matches(ROW)) return false;
    if (!held.has(e))
      held.set(
        e,
        new Set(
          [...e.querySelectorAll(PRESS)]
            .filter((p) => shown(p) && !p.parentElement!.closest(PRESS))
            .map((p) => thing(p, e)),
        ).size > 1,
      );
    return held.get(e)!;
  };
  // a card: a box, a section, «Il giorno» and its levels (a painted panel, not a tile)
  const CARD =
    ".k-box, .k-section, .k-block, .k-elenco, .k-dh, .k-dh-level, .k-page, .k-sheet";
  // allowed without a tile, each for its reason:
  const FREE_OK = [
    "h1, h2, h3", // a page's, a section's name: it names the tiles under it, it is no fact
    ".k-ph, .k-nav, .k-dock, .k-fab, .k-toastbar, .k-backdrop", // the page's own frame
    "input, select, textarea, label, summary", // a form's controls and their names
    "svg, .k-week, .k-month, .k-monthtile, .k-timerow, .k-rail", // an instrument's own labels: a chart, the week, the hours
    ".k-sr", // clipped to 1 px: heard, never on the screen (VIS-20)
  ].join(", ");
  const scrolls = (e: Element) => {
    const cs = getComputedStyle(e);
    return ["auto", "scroll"].includes(cs.overflowX) && e.scrollWidth > e.clientWidth + 1;
  };

  // the line that cuts these words with «…», the outermost: what `RollText` takes, some time after
  // the page is drawn (its `cutLine`). Read the same before and after, or a slow page has more cases
  const cuts = new Map<Element, Element | null>();
  const cutLine = (e: Element): Element | null => {
    if (!cuts.has(e)) {
      const over =
        e.scrollWidth > e.clientWidth + 1 &&
        getComputedStyle(e).textOverflow === "ellipsis";
      const up = e.parentElement && cutLine(e.parentElement);
      cuts.set(e, up || (over || e.hasAttribute("data-roll") ? e : null));
    }
    return cuts.get(e)!;
  };

  // text: every visible text node, to its nearest painted ancestor
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  const seenText = new Set<Element>();
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || !n.textContent?.trim() || seenText.has(el) || !shown(el)) continue;
    if (el.closest(FREE_OK)) continue;
    // a value and its unit are one place
    if (el.parentElement && seenText.has(el.parentElement)) continue;
    let s: Element | null = el;
    while (s && s !== main && !painted(s)) s = s.parentElement;
    if (s && s.matches(CARD) && !s.matches(ROW)) {
      seenText.add(el);
      res.text.push(`${name(el)} «${clean(el.textContent ?? "")}»${where(el)}`);
      // the numbers over a chart's bars (`LiveRun`) are its labels, as an svg's are
    } else if (s && s !== main && group(s) && !el.closest(".k-liveserie")) {
      seenText.add(el);
      res.group.push(
        `${name(el)} «${clean(el.textContent ?? "")}» on ${name(s)}${where(el)}`,
      );
    }
  }

  // each tile's own words (a tile inside it keeps its own): the rects of their lines
  type Rects = DOMRect[];
  const tiles = new Map<Element, { el: Element; rects: Rects }[]>();
  const w3 = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let n = w3.nextNode(); n; n = w3.nextNode()) {
    const el = n.parentElement;
    if (!el || !n.textContent?.trim() || !shown(el)) continue;
    // the week, the row of days and the hours are instruments, as above
    if (
      el.closest("svg, select, textarea, .k-sr, .k-week, .k-timerow, .k-month, .k-rail")
    )
      continue;
    let s: Element | null = el;
    while (s && s !== main && !painted(s)) s = s.parentElement;
    if (!s) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    // a long name, cut or rolling over its whole window: the window is what it covers
    // one cut at its last line (`line-clamp`): the lines past it are not on the screen
    const foot =
      getComputedStyle(el).webkitLineClamp === "none"
        ? Infinity
        : el.getBoundingClientRect().bottom;
    const rects = [...(cutLine(el) ?? range).getClientRects()].filter(
      (r) => r.width > 0 && r.height > 0 && r.top < foot - 1,
    );
    tiles.set(s, [...(tiles.get(s) ?? []), { el, rects }]);
  }
  const words = (e: Element) => "«" + clean((e as HTMLElement).innerText ?? "") + "»";

  // lines: three lines of text in one tile; words side by side are one line
  for (const [tile, texts] of tiles) {
    if (tile.matches(CARD) && !tile.matches(ROW)) continue;
    const lines: { top: number; bottom: number }[] = [];
    // a shut row's tile is its head: a field it holds below («Marca») is another thing
    const own = tile.matches(ROW) ? texts.filter((t) => t.el.closest(".k-top")) : texts;
    for (const r of own.flatMap((t) => t.rects).sort((a, b) => a.top - b.top)) {
      const l = lines.at(-1);
      const both = l ? Math.min(l.bottom, r.bottom) - Math.max(l.top, r.top) : 0;
      if (l && both > Math.min(l.bottom - l.top, r.height) / 2)
        l.bottom = Math.max(l.bottom, r.bottom);
      else lines.push({ top: r.top, bottom: r.bottom });
    }
    if (lines.length > 2) res.lines.push(`${name(tile)} ${words(tile)}${where(tile)}`);
  }

  // inner: in a box's head, a painted button inside a painted tile
  for (const b of main.querySelectorAll(
    ".k-top button, .k-top a, .k-top [role=button]",
  )) {
    if (!shown(b) || !painted(b)) continue;
    const s = b.parentElement!.closest(".k-top, .k-top *");
    for (let up: Element | null = s; up && !up.matches(".k-top"); up = up.parentElement)
      if (painted(up)) {
        res.inner.push(`${name(b)} ${words(b)} in ${name(up)}${where(b)}`);
        break;
      }
  }

  // art: words over an icon or the box's drawing, as painted (its turn and its clip too)
  const opaque = (e: Element) => {
    const cs = getComputedStyle(e);
    const alpha = (c: string) => {
      const a = /^rgba\(.*,\s*([\d.]+)\)$/.exec(c) ?? /\/\s*([\d.]+)\)$/.exec(c);
      return c === "transparent" ? 0 : a ? Number(a[1]) : 1;
    };
    return alpha(cs.backgroundColor) === 1;
  };
  const seen = (e: Element) => {
    let o = 1;
    for (let s: Element | null = e; s && s !== main; s = s.parentElement)
      o *= Number(getComputedStyle(s).opacity);
    return o > 0.02;
  };
  const drawings = [...main.querySelectorAll(".k-glyph svg")]
    .filter((g) => !g.closest(".k-backdrop") && seen(g))
    .map((g) => {
      const clip = g.closest(".k-artclip")?.getBoundingClientRect();
      const rects = [...g.querySelectorAll("path, circle, rect, line, ellipse, polyline")]
        .map((x) => x.getBoundingClientRect())
        .map((r) => ({
          left: Math.max(r.left, clip?.left ?? r.left),
          right: Math.min(r.right, clip?.right ?? r.right),
          top: Math.max(r.top, clip?.top ?? r.top),
          bottom: Math.min(r.bottom, clip?.bottom ?? r.bottom),
        }));
      return { g, rects, box: g.closest(".k-artclip")?.parentElement ?? null };
    });
  for (const [tile, texts] of tiles)
    for (const { g, rects, box } of drawings) {
      const own = box ? box.contains(tile) : tile.contains(g);
      if (!own) continue;
      // a tile that is not see-through hides the drawing behind it
      let hid = false;
      for (let s: Element | null = tile; box && s && s !== box; s = s.parentElement)
        if (opaque(s)) hid = true;
      if (hid) continue;
      const over = texts.find((t) =>
        t.rects.some((a) =>
          rects.some(
            (b) =>
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2,
          ),
        ),
      );
      if (over)
        res.art.push(
          `${name(over.el)} «${clean(over.el.textContent ?? "")}» over ${box ? "the box's drawing" : "its icon"}${where(over.el)}`,
        );
    }

  // heads: the rows of one section, shut with shut and open with open, have one head
  const groups = new Map<
    string,
    Map<string, { sig: string; left: number; row: Element }[]>
  >();
  const idOfEl = new Map<Element, number>();
  const num = (e: Element | null) => {
    if (!e) return 0;
    if (!idOfEl.has(e)) idOfEl.set(e, idOfEl.size + 1);
    return idOfEl.get(e)!;
  };
  for (const row of main.querySelectorAll(".k-row")) {
    const title = row.querySelector(".k-shape > .k-box > .k-top .k-title");
    if (!title || !shown(title)) continue;
    const box = title.closest(".k-box")!;
    const section = row.closest(".k-section, .k-block, .k-elenco, .k-sheet, .k-page");
    const key = [num(section), num(row.parentElement!.closest(".k-box"))].join("|");
    const icon = box.querySelector(":scope > .k-top > .k-lead .k-glyph");
    let s: Element | null = title;
    while (s && s !== box && !painted(s)) s = s.parentElement;
    const tiled = !!s && (s !== box || box.matches(ROW));
    const centred = getComputedStyle(title).textAlign === "center";
    const range = document.createRange();
    range.selectNodeContents(title);
    const sig = [
      icon && shown(icon) ? "icon" : "no icon",
      tiled ? "name in a tile" : "name loose",
      ...(centred ? ["centred"] : []),
    ].join(", ");
    const state = box.matches(".is-open") ? "open" : box.matches(ROW) ? "row" : "shut";
    const g = groups.get(key) ?? groups.set(key, new Map()).get(key)!;
    // a centred name starts where its length says: its edge is not judged
    // and one that rolls (`RollText`) has slid by its scroll: its edge is where it rests
    const slid = title.closest("[data-roll]")?.scrollLeft ?? 0;
    const left = centred ? NaN : range.getBoundingClientRect().left + slid;
    g.set(state, [...(g.get(state) ?? []), { sig, left, row }]);
  }
  for (const g of groups.values())
    for (const rows of g.values()) {
      const count = (sig: string) => rows.filter((r) => r.sig === sig).length;
      const common = rows.reduce(
        (a, r) => (count(r.sig) > count(a) ? r.sig : a),
        rows[0]!.sig,
      );
      const lefts = rows
        .filter((r) => r.sig === common)
        .map((r) => r.left)
        .sort((a, b) => a - b);
      const left = lefts[Math.floor(lefts.length / 2)]!;
      for (const r of rows) {
        const t = clean(r.row.querySelector(".k-title")!.textContent ?? "");
        const sec = r.row
          .closest(".k-section, .k-block, .k-elenco")
          ?.querySelector("h2, h3");
        const at = sec ? " in «" + clean(sec.textContent ?? "") + "»" : "";
        if (r.sig !== common)
          res.heads.push(`«${t}»: ${r.sig}, the others ${common}${at}`);
        else if (Math.abs(r.left - left) > 2)
          res.heads.push(`«${t}»: its name starts off the others' edge${at}`);
      }
    }

  // end: an action to make something new, under the last row of a list in its card
  const ACT = /^(\+\s*[^\d\s]|nuov[oa]\b|aggiungi\b)/i;
  for (const a of main.querySelectorAll("button, a")) {
    if (!shown(a) || a.closest(".k-ph, .k-nav, .k-dock, .k-fab, .k-sheet, .k-top"))
      continue;
    const label = clean(a.textContent ?? "");
    // on the raw words: «+10» (more of a list, §239) is allowed, a «+» before a word is not
    if (!ACT.test((a.textContent ?? "").trim())) continue;
    // a number asked for stands in its own place («+ €», W-56): it makes no new row
    if (a.matches(".k-missing")) continue;
    const card =
      a.parentElement?.closest(".k-section, .k-block, .k-elenco, .k-box") ?? main;
    const lists = [...card.querySelectorAll("ul, ol, .k-list, [role=list]")].filter(
      (l) => shown(l) && !l.contains(a) && l.children.length > 1,
    );
    // below = the row above ends before the action's middle (a link's line box overlaps a gap)
    const ab = a.getBoundingClientRect();
    const mid = (ab.top + ab.bottom) / 2;
    // the kit's lists are a stack of rows (`Library`, `List`): the action as the stack's last
    // row, under rows of its own kind (image-1 «+ Nuova scheda», image-6 «+ Nuovo ciclo»)
    let row: Element = a;
    while (
      row.parentElement &&
      row.parentElement !== card &&
      row.parentElement.children.length === 1
    )
      row = row.parentElement;
    const stack = row.parentElement;
    const rows = stack ? [...stack.children].filter(shown) : [];
    // the row above, past any sentence; a heading there (or nothing) means no list above:
    // «Nessun tracker tuo» then «+» is an empty list's head, a goal's «Oggi: …» is not a row
    const above = rows
      .slice(0, -1)
      .reverse()
      .find((e) => !e.matches("p"));
    const lastRow =
      rows[rows.length - 1] === row &&
      !!above &&
      !above.matches("h1, h2, h3") &&
      above.getBoundingClientRect().bottom <= mid;
    if (lastRow || lists.some((l) => l.getBoundingClientRect().bottom <= mid))
      res.end.push(`«${label}» after a list${where(a)}`);
  }

  // row: a row of tiles fills its width (W-12): as wide as its parent, its tiles to its end
  for (const r of main.querySelectorAll(".k-hrow, .k-fillrow, .k-ftiles, .k-cubetiles")) {
    if (!shown(r) || r.closest(".k-sheet")) continue;
    const rb = r.getBoundingClientRect();
    const p = r.parentElement!;
    const pcs = getComputedStyle(p);
    const pb = p.getBoundingClientRect();
    const inner = pb.width - parseFloat(pcs.paddingLeft) - parseFloat(pcs.paddingRight);
    const kids = [...r.children].filter(shown);
    if (!kids.length) continue;
    if (pcs.display !== "flex" && pcs.display !== "grid" && rb.width < inner - 2)
      res.row.push(
        `${name(r)} ${Math.round(inner - rb.width) > 0 ? "narrower than its parent" : ""}${where(r)}`.replace(
          /  /g,
          " ",
        ),
      );
    if (scrolls(r)) continue;
    const right = Math.max(...kids.map((k) => k.getBoundingClientRect().right));
    const cs = getComputedStyle(r);
    const end = rb.right - parseFloat(cs.paddingRight);
    if (right < end - 8) res.row.push(`${name(r)} leaves room at its end${where(r)}`);
    // side by side on one line, tiles stand at one gap
    const line = kids
      .map((k) => k.getBoundingClientRect())
      .filter((k, _, all) => Math.abs(k.top - all[0]!.top) <= 2)
      .sort((a, b) => a.left - b.left);
    const gaps = line.slice(1).map((k, i) => k.left - line[i]!.right);
    if (gaps.length > 1 && Math.max(...gaps) - Math.min(...gaps) > 2)
      res.row.push(`${name(r)} has uneven gaps${where(r)}`);
    if (right > end + 1 && cs.overflowX !== "visible")
      res.row.push(`${name(r)} cuts a tile${where(r)}`);
  }

  // scroll: a scrollbar on a touch screen, arrows to page through time
  const touch = !matchMedia("(pointer: fine)").matches;
  for (const e of main.querySelectorAll("*")) {
    if (touch && scrolls(e) && getComputedStyle(e).scrollbarWidth !== "none")
      res.scroll.push(`${name(e)} shows a scrollbar${where(e)}`);
    // the live card's two dots switch between two views of one thing, not through time (PAT-63)
    if (e.matches("button, a") && !e.matches(".k-livedots") && shown(e)) {
      const t = (e.textContent ?? "").trim();
      const l = e.getAttribute("aria-label") ?? "";
      if (/^[‹›←→<>]$/.test(t) || /(precedente|successiv)/i.test(l))
        res.scroll.push(`arrow «${t || l}»${where(e)}`);
    }
  }

  // out: words past the edge of their own surface (a tile, a box), nothing scrolling between
  const seenOut = new Set<string>();
  const w2 = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  for (let n = w2.nextNode(); n; n = w2.nextNode()) {
    const el = n.parentElement;
    if (
      !el ||
      !n.textContent?.trim() ||
      !shown(el) ||
      el.closest("[aria-hidden=true], .k-sr, .k-vh, .k-art, svg")
    )
      continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const t = range.getBoundingClientRect();
    if (!t.width) continue;
    // an ellipsis is a cut on purpose (a long name on one line), not a spill
    if (getComputedStyle(el).textOverflow === "ellipsis") continue;
    // so is a line that rolls (RollText), its ends hidden by its own tile, and what is in it
    if (cutLine(el)) continue;
    let s: Element | null = el;
    let scroller = false;
    while (s && s !== main) {
      if (s !== el && scrolls(s)) scroller = true;
      if (s !== el && (painted(s) || s.matches(".k-box"))) break;
      s = s.parentElement;
    }
    if (!s || s === main || scroller) continue;
    const b = s.getBoundingClientRect();
    const past = Math.max(t.right - b.right, b.left - t.left);
    if (past > 1) {
      const line = `${name(el)} «${clean(n.textContent)}» past ${name(s)}${where(s)}`;
      if (!seenOut.has(line)) res.out.push(line);
      seenOut.add(line);
    }
  }
  return res;
}
