/**
 * Every edit in a tile, measured in the browser (change 2026-12-05-edit-engine, his W-134: «si
 * rompe tutto lo spazio e il design e il padding e questa cosa non va mai bene quando si
 * interagisce, modifica qualche dato, deve essere una regola ferrea»). Runs inside
 * `page.evaluate`: no imports. Each editor on the page is opened the way a hand opens it (a
 * hold = the `contextmenu` `useHold` listens to; a tap = a click), measured before and during,
 * then put back with Esc:
 *
 * - grows: the box around the editor changes its height (R1: nothing moves);
 * - row: the editor's own row changes its height, or scrolls sideways by itself (R1);
 * - page: the page scrolls by itself (R1);
 * - word: a word that was not there appears in the row (R2: no word appears).
 */
export async function measureEdits() {
  const HOLD =
    ".k-misnum.k-hold:not(.k-tap), .k-head.k-hold, .k-steptap.k-hold, .k-dockchip.k-hold, .k-variant.k-hold, .k-mcell.k-hold, .k-ring-sq.k-hold";
  // `.k-tap`: a fact's tile, changed on its tap (R6)
  const TAP =
    "button.k-btn.act.icon.note, button.k-iamount, button.k-misnum.k-tap, .k-iname.k-editable";
  // a line's brand · confezione opens one row under it — his pick (Q-409 (c), W-145 «preferisco
  // sotto»): the one edit that may move what is below, by one row of the Library's tiles at most
  const UNDER = ".k-iname.k-editable";
  const ROW = 36;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const shown = (e: Element) => {
    const r = e.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  };
  const all = () => [...document.querySelectorAll(HOLD + ", " + TAP)].filter(shown);
  // the words a hand reads, text node by text node: a native drop-down's options are not on the
  // page, and a row's choices (`.k-choice`, R5) are the values he picks from, not a word added
  const words = (e: Element) => {
    const out = new Set<string>();
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const el = t.parentElement;
      if (!el || el.closest("select, option, .k-choice") || !shown(el)) continue;
      for (const w of (t.textContent ?? "").split(/[^\p{L}]+/u))
        if (w.length > 2) out.add(w);
    }
    return out;
  };
  const text = (e: Element) =>
    ((e as HTMLElement).innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 18);
  const found: string[] = [];
  const n = all().length;
  for (let i = 0; i < n; i++) {
    const e = all()[i];
    if (!e) break;
    const hold = e.matches(HOLD);
    const box =
      e.closest(".k-box, .k-dock, .k-livefoot, .k-card") ??
      e.closest("section") ??
      document.body;
    const tile = e.closest(".k-fact, .k-step, .k-irow, .k-chead") ?? e;
    const row = tile.parentElement ?? box;
    const place = e.closest("section[id], [id]")?.id ?? "?";
    const name =
      `#${place} ${e.tagName.toLowerCase()}.${[...e.classList]
        .filter((c) => c !== "holding" && c !== "on")
        .slice(0, 3)
        .join(".")}` + ` «${text(tile) || text(e)}»`;
    e.scrollIntoView({ block: "center" });
    await wait(60);
    // its place, taken before the tap: a tapped key may be replaced by its choices (R5)
    const spot = e.closest("section[id], [id]") ?? box;
    const before = {
      box: box.getBoundingClientRect().height,
      row: row.getBoundingClientRect().height,
      left: row.scrollLeft,
      y: scrollY,
      // where its place sits on screen: a scroll that keeps it there is the browser holding the
      // view while something far away changes (a «cos'è» above shut, Q-472 (b)), not a move
      at: spot.getBoundingClientRect().top,
      words: words(row),
    };
    if (hold)
      e.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    else (e as HTMLElement).click();
    await wait(250);
    const d = (a: number, b: number) => Math.round(b - a);
    const free = e.matches(UNDER) ? ROW : 1;
    const said: string[] = [];
    if (
      box.isConnected &&
      Math.abs(d(before.box, box.getBoundingClientRect().height)) > free
    )
      said.push(`grows ${d(before.box, box.getBoundingClientRect().height)} px`);
    if (
      row.isConnected &&
      Math.abs(d(before.row, row.getBoundingClientRect().height)) > 1
    )
      said.push(`row ${d(before.row, row.getBoundingClientRect().height)} px`);
    // a row turned into its choices (R5) shows the one on: its place is its own, not a scroll
    if (
      row.isConnected &&
      !row.matches(".choosing") &&
      Math.abs(row.scrollLeft - before.left) > 1
    )
      said.push("row scrolls");
    const at = spot.getBoundingClientRect().top;
    if (Math.abs(scrollY - before.y) > 1 && Math.abs(at - before.at) > 1)
      said.push(`page ${d(before.y, scrollY)} px`);
    if (row.isConnected) {
      const added = [...words(row)].filter((w) => !before.words.has(w)).slice(0, 3);
      if (added.length) said.push("word «" + added.join(" ") + "»");
    }
    if (said.length) found.push(name + ": " + said.join(", "));
    const a = document.activeElement;
    if (a instanceof HTMLElement && a !== document.body) {
      a.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await wait(80);
      if (document.activeElement === a) a.blur();
    }
    await wait(150);
  }
  return { editors: n, found: [...new Set(found)].sort() };
}
