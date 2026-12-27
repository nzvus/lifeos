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
 * - word: a word that was not there appears in the row (R2: no word appears);
 * - moves: a value typed where it stands (`k-misin`, W-251) moves any piece of its box by more
 *   than 0,75 px: once open, with a far longer text typed, and after Esc. No baseline;
 * - a tile that grows (PAT-13, the user's 26 Dec) moves what is under it, on purpose: its own top
 *   edge and what stands above it do not move, its choices stay inside it, and after Esc every
 *   piece is where it was;
 * - leaves, covers: the field passes the edge of the painted tile its text stands in, or lies over
 *   another text that is seen (the user's 23 Dec: a long name over the next tile's number).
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
  // page, and a tile's choices (`.k-choiceopt`) are the values he picks from, not a word added
  const words = (e: Element) => {
    const out = new Set<string>();
    const walk = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
    for (let t = walk.nextNode(); t; t = walk.nextNode()) {
      const el = t.parentElement;
      if (!el || el.closest("select, option, .k-choiceopt") || !shown(el)) continue;
      for (const w of (t.textContent ?? "").split(/[^\p{L}]+/u))
        if (w.length > 2) out.add(w);
    }
    return out;
  };
  const text = (e: Element) =>
    ((e as HTMLElement).innerText ?? "").replace(/\s+/g, " ").trim().slice(0, 18);
  // where each piece of a box stands, from the box's own corner; what moves by itself at rest
  // (a liquid, a glow) is left out by reading it twice
  const places = (box: Element) => {
    const o = box.getBoundingClientRect();
    return new Map(
      [box, ...box.querySelectorAll("*:not(svg *, .k-misin, .k-missaid)")].map((e) => {
        const r = e.getBoundingClientRect();
        return [e, [r.x - o.x, r.y - o.y, r.width, r.height] as const];
      }),
    );
  };
  type Places = ReturnType<typeof places>;
  const apart = (a: Places, b: Places, skip = new Set<Element>()) =>
    [...a].flatMap(([e, r]) => {
      const q = b.get(e);
      if (skip.has(e) || (r[2] === 0 && r[3] === 0)) return [];
      const px = q ? Math.max(...r.map((v, i) => Math.abs(v - q[i]!))) : Infinity;
      // a ring's arc still settling is 0,5 px: under what an eye or a layout step is
      return px > 0.75 ? [[e, px] as const] : [];
    });
  const typed = (f: HTMLInputElement, v: string) => {
    f.value = v;
    f.dispatchEvent(new Event("input", { bubbles: true }));
  };
  // the one just opened: a sample drawn open beside it never has the focus
  const field = (box: Element) => {
    const a = document.activeElement;
    return a instanceof HTMLInputElement && a.matches(".k-misin") && box.contains(a)
      ? a
      : null;
  };
  // the field against the tile that is painted under its text, and against every other text
  const outside = (f: Element, under: Element, box: Element) => {
    const bad: string[] = [];
    const r = f.getBoundingClientRect();
    let tile: Element = under;
    const painted = (e: Element) => {
      const c = getComputedStyle(e);
      return c.backgroundColor !== "rgba(0, 0, 0, 0)" || c.backgroundImage !== "none";
    };
    while (tile !== box && tile.parentElement && !painted(tile))
      tile = tile.parentElement;
    const t = tile.getBoundingClientRect();
    const past = Math.max(r.right - t.right, t.left - r.left);
    if (past > 1) bad.push(`leaves its tile by ${Math.round(past)} px`);
    const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const by = n.parentElement;
      if (!by || !(n.textContent ?? "").trim() || under.contains(by)) continue;
      if (by.closest("[aria-hidden='true'], .k-sr, .k-misin, .k-missaid")) continue;
      if (getComputedStyle(by).visibility === "hidden") continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      // only what is seen of it: a text cut by a piece around it ends there
      const { left, right, top, bottom } = range.getBoundingClientRect();
      const q = { left, right, top, bottom };
      for (let c: Element | null = by; c && c !== box; c = c.parentElement) {
        if (getComputedStyle(c).overflow === "visible") continue;
        const k = c.getBoundingClientRect();
        q.left = Math.max(q.left, k.left);
        q.right = Math.min(q.right, k.right);
        q.top = Math.max(q.top, k.top);
        q.bottom = Math.min(q.bottom, k.bottom);
      }
      if (
        Math.min(q.right, r.right) - Math.max(q.left, r.left) > 1 &&
        Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top) > 1
      )
        bad.push(`covers «${(n.textContent ?? "").trim().slice(0, 12)}»`);
    }
    return bad;
  };
  // at rest: every move that ends has ended. The save before this editor redraws the box's own bars,
  // `.k-seg`'s width in 500 ms: a place read in that move's slow tail passes for still, then is 1 px off
  const settled = async (box: Element) => {
    const moving = () =>
      box
        .getAnimations({ subtree: true })
        .filter(
          (a) =>
            a.playState === "running" &&
            Number.isFinite(a.effect?.getComputedTiming().endTime),
        );
    for (let m = moving(); m.length; m = moving())
      await Promise.allSettled(m.map((a) => a.finished));
  };
  // a gallery's saved number goes back to its caller's 4 s later (`value-edit.ts` SETTLE_MS): drawn
  // anew inside another editor's measure it read as that one's move. One due soon is waited for
  const BACK = 4000;
  const backs: { e: Element; at: number }[] = [];
  const givenBack = async (box: Element) => {
    for (const b of backs) {
      const left = b.at - performance.now();
      if (left > -100 && left < 1000 && box.contains(b.e)) await wait(left + 150);
    }
  };
  let fields = 0;
  let choices = 0;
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
    await settled(box);
    // a variant's hold picks it too, as its tap does (W-273 (3)): the pick writes its name whole and
    // more of it (W-214). Picked first and shut, so what is measured is the edit alone
    if (e.matches(".k-variant[aria-pressed='false']")) {
      (e as HTMLElement).click();
      await wait(300);
      e.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await wait(300);
      await settled(box);
    }
    await givenBack(box);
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
    const rest = places(box);
    const own = new Set<Element>([row, ...row.querySelectorAll("*")]);
    await wait(60);
    const still = new Set(apart(rest, places(box)).map(([x]) => x));
    if (hold)
      e.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    else (e as HTMLElement).click();
    await wait(250);
    const d = (a: number, b: number) => Math.round(b - a);
    const grew = tile.isConnected && tile.matches(".k-grown");
    const free = grew ? Infinity : e.matches(UNDER) ? ROW : 1;
    const said: string[] = [];
    if (
      box.isConnected &&
      Math.abs(d(before.box, box.getBoundingClientRect().height)) > free
    )
      said.push(`grows ${d(before.box, box.getBoundingClientRect().height)} px`);
    if (
      !grew &&
      row.isConnected &&
      Math.abs(d(before.row, row.getBoundingClientRect().height)) > 1
    )
      said.push(`row ${d(before.row, row.getBoundingClientRect().height)} px`);
    // a grown tile cut by its row's end is brought in sight by the least
    if (row.isConnected && !grew && Math.abs(row.scrollLeft - before.left) > 1)
      said.push("row scrolls");
    const at = spot.getBoundingClientRect().top;
    // a grown one's end is brought in sight above the dock, by the least
    if (!grew && Math.abs(scrollY - before.y) > 1 && Math.abs(at - before.at) > 1)
      said.push(`page ${d(before.y, scrollY)} px`);
    if (row.isConnected) {
      const added = [...words(row)].filter((w) => !before.words.has(w)).slice(0, 3);
      if (added.length) said.push("word «" + added.join(" ") + "»");
    }
    if (grew) {
      choices++;
      await settled(box);
      const t = tile.getBoundingClientRect();
      const top = rest.get(tile)![1];
      const now = places(box);
      const m = apart(rest, now, still).filter(([x]) => {
        const was = rest.get(x)!;
        // above it, wholly: not a piece it is in, nor one under it
        return !own.has(x) && was[1] + was[3] <= top + 0.75;
      })[0];
      if (m) said.push(`it moves what is above it (${m[0].className})`);
      if (Math.abs(now.get(tile)![1] - top) > 0.75) said.push("its top edge moves");
      // its size stays, its neighbours do not move sideways past what the row slid (`kinds.md` 9)
      const slid = row.scrollLeft - before.left;
      const beside = [...row.children].find((x) => {
        const was = rest.get(x);
        return was && Math.abs(now.get(x)![0] + slid - was[0]) > 0.75;
      });
      if (beside) said.push(`a tile beside moves (${beside.className})`);
      if (Math.abs(t.width - rest.get(tile)![2]) > 0.75) said.push("its width changes");
      // what it holds is one area with it: as wide as its row, no gap, nothing out of it
      const part = box.querySelector(".k-grownpart:not(.alone)");
      const p = part?.getBoundingClientRect();
      if (!part || !p) said.push("nothing under it");
      else {
        if (t.left < p.left - 1 || t.right > p.right + 1)
          said.push("it stands beside its part");
        for (const c of part.querySelectorAll(".k-choiceopt, .k-readtile")) {
          const q = c.getBoundingClientRect();
          if (q.left < p.left || q.right > p.right || q.bottom > p.bottom)
            said.push(`«${text(c)}» leaves its tile`);
        }
      }
      e.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await wait(300);
      await settled(box);
      if (tile.matches(".k-grown")) said.push("stays grown after Esc");
      // the row slid to bring it in sight and stays there: slid back, every piece is where it was
      row.scrollLeft = before.left;
      const back = apart(rest, places(box), still)[0];
      if (back) said.push(`shut, a piece is not where it was (${back[0].className})`);
    }
    const f = field(box);
    if (f) {
      fields++;
      const moves = (when: string) => {
        const m = apart(rest, places(box), still).sort((a, b) => b[1] - a[1])[0];
        if (m)
          said.push(
            `moves ${m[1] === Infinity ? "a piece drawn anew" : Math.round(m[1] * 10) / 10 + " px"} ${when} (${m[0].className})`,
          );
      };
      moves("open");
      // … and what is typed starts where the value stood, in its size (a number at its tile's
      // end is written from its last digit)
      const mine = f.getBoundingClientRect();
      const far = (u: Element) => {
        const q = u.getBoundingClientRect();
        return (
          Math.abs(q.top + q.height / 2 - mine.top - mine.height / 2) +
          Math.max(0, q.left - mine.right, mine.left - q.right)
        );
      };
      const at = [...box.querySelectorAll("[data-under]")].sort(
        (a, b) => far(a) - far(b),
      )[0];
      if (at) said.push(...outside(f, at, box));
      const text = at && document.createTreeWalker(at, NodeFilter.SHOW_TEXT).nextNode();
      const type = getComputedStyle(f);
      if (text && type.textAlign === "right") {
        const r = document.createRange();
        const words = text.textContent ?? "";
        r.setStart(text, 0);
        r.setEnd(text, words.search(/\d\D*$/) + 1);
        const x = f.getBoundingClientRect().right - parseFloat(type.paddingRight);
        const off = Math.abs(x - r.getBoundingClientRect().right);
        if (off > 1) said.push(`the number ends ${Math.round(off)} px off`);
      }
      if (text && type.textAlign !== "right") {
        const r = document.createRange();
        r.selectNode(text);
        const x = f.getBoundingClientRect().left + parseFloat(type.paddingLeft);
        // a line longer than its tile rolls (`RollText`): what is seen of it starts at its cut
        const off = Math.abs(
          x - Math.max(r.getBoundingClientRect().left, at!.getBoundingClientRect().left),
        );
        if (off > 1) said.push(`the text starts ${Math.round(off)} px off`);
        if (type.fontSize !== getComputedStyle(text.parentElement!).fontSize)
          said.push("another size of type");
      }
      typed(f, f.value + (f.inputMode === "text" ? " molto molto lungo" : "123456"));
      await wait(60);
      moves("typing");
      f.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await wait(120);
      if (f.isConnected) said.push("stays open after Esc");
      moves("shut");
      // a number saved: the new one is drawn at once, where the old one was (W-251)
      if (f.inputMode === "decimal" && e.isConnected) {
        if (hold)
          e.dispatchEvent(
            new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
          );
        else (e as HTMLElement).click();
        await wait(150);
        const again = field(box);
        if (again) {
          typed(again, "7");
          again.dispatchEvent(
            new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
          );
          backs.push({ e, at: performance.now() + BACK });
          await wait(30);
          const now = box.querySelector(".k-missaid");
          if (now && !now.textContent?.includes("7"))
            said.push("the new value is not drawn while it saves");
        }
      }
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
  return { editors: n, fields, choices, found: [...new Set(found)].sort() };
}
