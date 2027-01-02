/**
 * Where a value's field goes (`value-edit.tsx`, PAT-13): over the value's own text, in its type,
 * out of the flow, so nothing around it can move. The field reaches to the end of the room its
 * tile leaves free, which nobody sees (it has no ground of its own): a longer text has a place to
 * go before it scrolls inside. It never leaves the tile, nor covers a text beside it (the user's
 * 23 Dec: a name being typed ran over the next tile's number).
 */

/** The tile a value stands in: what its field may not pass. */
const TILE =
  ".k-editable, .k-msky-row, .k-mcell, .k-ring-sq, .k-variant, .k-head, .k-iqty, .k-kcell, .k-knums, .k-stepface, .k-rail, .k-dockchip";
/** In a head of several tiles, the one its name stands in. */
const NAME_TILE = ".k-hlead";
/** Under this a number has no room to be typed: it takes the room before it instead. */
const ROOM = 34;

type Box = { left: number; right: number; top: number; bottom: number };

/** Whether an element writes a text of its own, whatever it holds beside it («82 <small>volte»). */
const writes = (el: Element) =>
  [...el.childNodes].some(
    (n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim() !== "",
  );

/** The first written text under an element, and what draws it. */
function firstText(el: HTMLElement): Text | null {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode())
    if ((t.textContent ?? "").trim()) return t as Text;
  return null;
}

/** The box a text is seen in: its line, cut by the piece that cuts it. */
function seen(target: HTMLElement): Box {
  const r = document.createRange();
  r.selectNodeContents(target);
  // jsdom draws nothing
  const t = r.getBoundingClientRect?.() ?? target.getBoundingClientRect();
  const e = target.getBoundingClientRect();
  if (t.width === 0) return e;
  const cut = getComputedStyle(target).overflowX !== "visible";
  return {
    left: cut ? Math.max(t.left, e.left) : t.left,
    right: cut ? Math.min(t.right, e.right) : t.right,
    top: t.top,
    bottom: t.bottom,
  };
}

/**
 * The free room on a text's line: from the end of what is before it to the start of what is after
 * it, inside the tile. Pure.
 */
export function roomOf(text: Box, tile: Box, others: readonly Box[], pad = 4): Box {
  let left = tile.left + pad;
  let right = tile.right - pad;
  for (const o of others) {
    if (o.right - o.left <= 0 || o.bottom <= text.top + 1 || o.top >= text.bottom - 1)
      continue;
    if (o.left >= text.right - 1) right = Math.min(right, o.left - 2);
    else if (o.right <= text.left + 1) left = Math.max(left, o.right + 2);
  }
  return {
    ...text,
    left: Math.min(left, text.left),
    right: Math.max(right, text.right),
  };
}

/** Is a text narrower than its room as far from one end of it as from the other? Pure. */
export const evenly = (text: Box, room: Box): boolean =>
  text.left - room.left > 2 &&
  Math.abs(text.left - room.left - (room.right - text.right)) <= 2;

const TYPE = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "fontVariantNumeric",
  "letterSpacing",
  "textTransform",
  "color",
  "textShadow",
] as const;

/**
 * All is read first, then all is written: a computed style is the page's own at that moment, so one
 * read after a write has the whole page styled again (W-280: 8 times for each field that opened,
 * 37 ms each in the gallery).
 */
export function placeField(el: HTMLElement, target: HTMLElement, host: HTMLElement) {
  const written = firstText(target);
  const face = getComputedStyle(written?.parentElement ?? target);
  // a unit is smaller than its number: the line is the number's own
  const line = written ? lineOf(written) : null;
  const text = { ...seen(target), ...(line ?? {}) };
  // a name cut at two lines: its field is no higher than what is seen of it
  const foot = target.getBoundingClientRect().bottom;
  if (text.bottom - foot > (text.bottom - text.top) / 4) text.bottom = foot;
  const tile =
    target.closest<HTMLElement>(NAME_TILE) ?? host.closest<HTMLElement>(TILE) ?? host;
  const others = [...tile.querySelectorAll<HTMLElement>("*")]
    .filter(
      (o) =>
        o !== el &&
        (o.childElementCount === 0 || writes(o)) &&
        !target.contains(o) &&
        !o.contains(target) &&
        !o.closest("[aria-hidden='true']") &&
        getComputedStyle(o).visibility !== "hidden",
    )
    .map((o) => o.getBoundingClientRect());
  const room = roomOf(text, tile.getBoundingClientRect(), others);
  // a number at its tile's end is written towards the start, its last digit where it was
  const end =
    (face.textAlign === "right" ||
      face.textAlign === "end" ||
      room.right - text.left < ROOM) &&
    text.left - room.left > room.right - text.right;
  const last = written && digitsEnd(written);
  // no digit yet («—») and as far from both ends: what is typed stays in the middle
  const middle = !!written && last === null && evenly(text, room);
  const from = end || middle ? room.left : text.left;
  // no digit yet, at the end: it ends where the «—» did, not at the tile's edge
  const digits = end && written ? (last ?? text.right) : null;
  const box = (el.offsetParent ?? document.documentElement) as HTMLElement;
  const at = box.getBoundingClientRect();
  // a line drawn smaller to fit (`FitLine`) draws its field smaller too
  const zoom = (el as { currentCSSZoom?: number }).currentCSSZoom ?? 1;
  const faceZoom = (target as { currentCSSZoom?: number }).currentCSSZoom ?? 1;
  const px = (n: number) => n / zoom + "px";
  const left = from - at.left + box.scrollLeft * zoom - box.clientLeft * zoom;
  const top = text.top - at.top + box.scrollTop * zoom - box.clientTop * zoom;
  const type = TYPE.map((k) => [k, face[k]] as const);
  const size = (parseFloat(face.fontSize) * faceZoom) / zoom;

  for (const [k, v] of type) el.style[k] = v;
  if (faceZoom !== zoom) el.style.fontSize = size + "px";
  el.style.textAlign = middle ? "center" : end ? "right" : "left";
  el.style.paddingRight =
    end && !middle && digits !== null ? px(Math.max(0, room.right - digits)) : "0";
  el.style.left = px(left);
  el.style.top = px(top);
  el.style.width = px(room.right - from);
  el.style.height = el.style.lineHeight = px(text.bottom - text.top);
}

/** The line of a written text, as high as its own type. */
function lineOf(t: Text): { top: number; bottom: number } | null {
  const r = document.createRange();
  r.selectNode(t);
  const b = r.getBoundingClientRect?.();
  return b && b.height > 0 ? { top: b.top, bottom: b.bottom } : null;
}

/** Where a number's last digit ends, an hour's too, its unit after it. */
function digitsEnd(t: Text): number | null {
  const m = /^[^\d]*[\d.,:]*\d/.exec(t.data);
  if (!m) return null;
  const r = document.createRange();
  r.setStart(t, 0);
  r.setEnd(t, m[0].length);
  return r.getBoundingClientRect?.().right ?? null;
}

/** A shown text with its number changed, its sign and unit kept («× 1,5» → «× 2»). Pure. */
export function sayIn(shown: string, now: string): string {
  return /\d/.test(shown) && /^[\d.,]+$/.test(now)
    ? shown.replace(/\d[\d.,]*/, now)
    : now;
}

/** The value's text drawn again with the new value in it: its unit, its type, its colour. */
export function writeSaid(el: HTMLElement, target: HTMLElement, now: string) {
  const written = firstText(target);
  const face = written?.parentElement ?? target;
  el.replaceChildren(...[...face.childNodes].map((n) => n.cloneNode(true)));
  const first = firstText(el);
  if (first) first.data = sayIn(first.data, now);
  else el.textContent = now;
  // a unit's own size is its place's: written on it, since the copy stands elsewhere
  [...face.children].forEach((c, i) => {
    const to = el.children[i];
    if (!(to instanceof HTMLElement)) return;
    const s = getComputedStyle(c);
    to.style.fontSize = s.fontSize;
    to.style.color = s.color;
  });
}
