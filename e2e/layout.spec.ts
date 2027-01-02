// VIS-04, PAT-01: every place keeps one gap between its cards, no frames, and nothing stuck to
// the bottom covers anything else, at 390, 320 and 360 px (one project each). His 14 Nov: «il
// padding è fatto male… alcune cose hanno i contorni altre no… non esistono tool appositi?».
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { edgesInPage } from "../scripts/ui-edges.mjs";
import { joinsInPage } from "../scripts/ui-joins.mjs";
import { siblingsInPage } from "../scripts/ui-measure.mjs";
import { giveBand, SMARTBAND } from "./band-hand";
import {
  measureBoxLines,
  measureConformity,
  measureHeads,
  measureLayout,
} from "./layout";
import { mine } from "./phone";
import { PAGES } from "./places";
import { REACT_KEY } from "../packages/kit/src/RollText";

const PLACES = [
  "/oggi",
  "/oggi/piano",
  // the Library is an area's since «Tutto» went (W-07)
  "/cibo/elenco",
  "/corpo/elenco",
  "/oggi/andamento",
  "/oggi/andamento/obiettivi",
];

test("one gap, no frames, nothing stuck over anything (VIS-04, PAT-01)", async ({
  page,
}) => {
  for (const url of PLACES) {
    await page.goto(url);
    const r = await page.evaluate(measureLayout);
    expect(r.want, "the gap token").toBeGreaterThan(0);
    expect.soft(r.gaps, url + ": gaps between cards").toEqual([]);
    expect.soft(r.frames, url + ": cards with a frame").toEqual([]);
    expect.soft(r.stuck, url + ": things stuck to the bottom").toEqual([]);
  }
});

test("a Box head's title, number, score and action on one line (VIS-40)", async ({
  page,
}) => {
  // the gallery too: it holds every state of a Box (a meta line, a wrapped head, open, a row)
  for (const url of [...PLACES, "/kit"]) {
    await page.goto(url);
    expect
      .soft(await page.evaluate(measureHeads), url + ": heads out of line")
      .toEqual([]);
  }
});

test("a Box's lines one gap apart, its head on one line while it fits (VIS-40)", async ({
  page,
}) => {
  for (const url of [...PLACES, "/kit"]) {
    await page.goto(url);
    // measured once the page is still: its fonts in, one motion time past (it failed 2 runs in 5
    // when it measured boxes still moving in, 24 Nov; memory flaky-box-lines-check)
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(700);
    expect
      .soft(await page.evaluate(measureBoxLines), url + ": a Box's lines")
      .toEqual([]);
  }
});

test("a row that scrolls sideways never scrolls or stretches up and down (his §241 (b))", async ({
  page,
}) => {
  for (const url of [...PLACES, "/kit"]) {
    await page.goto(url);
    const bad = await page.evaluate(() =>
      [...document.querySelectorAll("body *")].flatMap((el) => {
        const c = getComputedStyle(el);
        if (!["auto", "scroll"].includes(c.overflowX) || c.overflowY !== "auto")
          return [];
        // a box that scrolls both ways on purpose (a window, a sheet) says so: overflow: auto
        if (c.overscrollBehaviorY !== "auto") return [];
        return [el.className.toString().slice(0, 60)];
      }),
    );
    expect.soft(bad, url + ": sideways rows that also scroll up and down").toEqual([]);
  }
});

// Q-62 (a), his «yc» 27 Nov (W-13, `deprecated-study.md` §4): the five rules his photos break,
// each case listed per page and width. A case not in the baseline fails; a fixed one is taken
// out of it — the baseline only shrinks, like lint's (CONFORMITY_UPDATE=seed writes a new place, never a case more to a page the file holds;
// seed:<rule> writes a new rule's cases, once).
// After a fix:
//   CONFORMITY_UPDATE=1 npx playwright test e2e/layout.spec.ts -g conformity
const BASELINE = "e2e/conformity-baseline.json";

// Each page as it opens, then opened: every closed Box open and, on Today, «Il giorno» at its
// levels 1 and 2 (where his 27 Nov photos were taken, `deprecated-study.md` §4.1).
const HERO = "lifeos.level.oggi.giorno.hero";
async function openAll(page: Page, url: string, level: number) {
  await page.goto(url);
  await page.evaluate(([k, v]) => localStorage.setItem(k!, v!), [HERO, String(level)]);
  await page.reload();
  // a page that is not there has no words: it was measured as clean, and an update emptied its
  // cases (the gallery, on a build made without KIT_GALLERY)
  await expect(page.locator("main.k-page").first(), url + " is not there").toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  if (level > 0) await openBoxes(page);
  await still(page);
}

/** Every shut Box opened by its head; how many. */
async function openBoxes(page: Page) {
  let opened = 0;
  for (; opened < 40; opened++) {
    const closed = page.locator('main button.k-head[aria-expanded="false"]').first();
    if (!(await closed.count())) break;
    await closed.click();
  }
  return opened;
}

async function still(page: Page, first = 700) {
  // a page or a box still loading is a skeleton with no words: it would pass as clean. The
  // gallery shows skeletons as pieces of its own
  if (!page.url().endsWith("/kit"))
    await expect(page.locator(".k-skel"), page.url() + ": still loading").toHaveCount(0, {
      timeout: 15_000,
    });
  // the server's page, before React takes it over, is another one: its rows not yet laid out, its
  // long names not yet cut. The gallery's 10.000 pieces take longer than `first` on a slow runner.
  // (A form's hidden fields are Next's own: React never takes them)
  await page.waitForFunction(
    (key) =>
      [...document.querySelectorAll("main :not([type=hidden])")].every((e) =>
        Object.keys(e).some((k) => k.startsWith(key)),
      ),
    REACT_KEY,
    { timeout: 30_000 },
  );
  await page.waitForTimeout(first);
  // a tile still sliding in (`k-door-in`, up to 660 ms) reads as cut on a slow runner: wait
  // for every animation that ends (the weather's and the shimmer's never do), 5 s at most
  await page.evaluate(() =>
    Promise.race([
      Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => Number.isFinite(a.effect?.getComputedTiming().endTime))
          .map((a) => a.finished),
      ),
      new Promise((r) => setTimeout(r, 5000)),
    ]),
  );
}

/** Every rule's cases on the page as it stands, one line each, «×3» for the same line thrice. */
async function measured(page: Page): Promise<string[]> {
  const r = {
    ...(await page.evaluate(measureConformity)),
    // the pixels go: a case keeps its line when a font moves it by one. «empty band» stays
    // `ui-check`'s, for the eye: on a section with little in it, it is plain air
    siblings: (await page.evaluate(siblingsInPage, 24))
      .filter((c) => !c.startsWith("empty band"))
      .map((c) => c.replace(/\d+([/,×]\s?\d+)*/g, "#")),
    // what its look says against what it is, by piece: no words, they are the data's (W-289)
    edge: (await page.evaluate(edgesInPage))
      .filter((r) => r.bad)
      .map((r) => `${r.bad}: ${r.what}`),
  };
  return Object.entries(r).flatMap(([rule, cases]) => cases.map((c) => rule + ": " + c));
}
const TIMES = / ×(\d+)$/;
/** Lines as counts: a second case with the same words is a new case. */
function counted(lines: readonly string[]) {
  const n = new Map<string, number>();
  for (const l of lines) {
    const line = l.replace(TIMES, "");
    n.set(line, (n.get(line) ?? 0) + Number(TIMES.exec(l)?.[1] ?? 1));
  }
  return n;
}
const written = (n: Map<string, number>) =>
  [...n]
    .filter(([, k]) => k > 0)
    .map(([line, k]) => (k > 1 ? `${line} ×${k}` : line))
    .sort();

/** The baseline read once and written once a test: `judge` a page's cases, then `save`. */
function baseline() {
  const base: Record<string, string[]> = JSON.parse(readFileSync(BASELINE, "utf8"));
  const update = process.env.CONFORMITY_UPDATE;
  return {
    judge(key: string, lines: string[]) {
      const now = counted(lines);
      const kept = counted(base[key] ?? []);
      // the baseline only shrinks: a new case is fixed, never written in; `seed` writes only a
      // page or level it does not hold yet (a new place measured)
      const seed = update === "seed" && !(key in base);
      // `seed:<rule>`, once, with the commit that writes the rule: what stood before it, and no
      // other rule's line touched
      const rule = update?.startsWith("seed:") && update.slice(5) + ": ";
      if (rule)
        for (const [l, k] of now)
          if (l.startsWith(rule)) kept.set(l, Math.max(k, kept.get(l) ?? 0));
      const added = new Map([...now].map(([l, k]) => [l, k - (kept.get(l) ?? 0)]));
      expect
        .soft(
          seed ? [] : written(added),
          key + ": new cases (fix them; the baseline only shrinks)",
        )
        .toEqual([]);
      if (update)
        base[key] = seed
          ? written(now)
          : written(
              rule
                ? kept
                : new Map([...kept].map(([l, k]) => [l, Math.min(k, now.get(l) ?? 0)])),
            );
    },
    save() {
      if (update)
        writeFileSync(
          BASELINE,
          JSON.stringify(
            Object.fromEntries(Object.entries(base).sort(([a], [b]) => (a < b ? -1 : 1))),
            null,
            2,
          ) + "\n",
        );
    },
  };
}

/** Its joined tile at each place its row can stand: past an end, on it, in the round corner, clear. */
async function joinsAlong(page: Page, tab: Locator): Promise<string[]> {
  const found: string[] = [];
  const places = [-30, -3, 0, 2, 4, 6, 9, 60];
  for (const side of ["start", "end"] as const)
    for (const at of places) {
      const slid = await tab.evaluate(
        async (t, { side, at }) => {
          let row = t.parentElement;
          while (row && row.scrollWidth <= row.clientWidth + 1) row = row.parentElement;
          if (!row || !/auto|scroll/.test(getComputedStyle(row).overflowX)) return false;
          const [r, w] = [t.getBoundingClientRect(), row.getBoundingClientRect()];
          row.scrollLeft +=
            side === "start" ? r.left - w.left - at : r.right - w.right + at;
          // its scroll is told a frame later, and drawn in the next
          for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame);
          return true;
        },
        { side, at },
      );
      for (const f of await page.evaluate(joinsInPage)) found.push(`${side} ${at}: ${f}`);
      if (!slid) return found;
    }
  return found;
}

/** A variant's tile (a brand, a pack): two faults of `kit.css` that stand, BACKLOG W-216 (6). */
const KNOWN = [
  /: past its part at the (start|end) [12]\.\d px$/, // the row's own 2 px at each side
  /: another ground$/, // a pack with no tint: two greys
];

test("a tile joined to the part under it: one ground, no notch, no step, wherever its row stands (PAT-13, W-219)", async ({
  page,
}) => {
  test.setTimeout(180_000);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/kit");
  await page.evaluate(() => document.fonts.ready);
  const days = page.locator('[data-state="days-often"]');
  await expect
    .poll(() => days.locator(".k-timerow").evaluate((r) => r.scrollLeft))
    .toBeGreaterThan(100);
  // the days of a thing: the row's first, one in its middle, today, its last
  for (const day of ["2026-11-18", "2026-12-07", "2026-12-16", "2026-12-23"]) {
    const cell = days.locator(`.k-timeday[data-day="${day}"]`);
    await cell.evaluate((c: HTMLElement) => c.click());
    await expect(cell).toHaveClass(/opened/);
    expect.soft(await joinsAlong(page, cell), "the day " + day).toEqual([]);
  }
  // every tile of the gallery that grows, one after the other
  const tiles = page.locator("[data-grow]");
  const many = await tiles.count();
  let grew = 0;
  const seen = new Set<RegExp>();
  for (let i = 0; i < many; i++) {
    const tile = tiles.nth(i);
    if (!(await tile.isVisible())) continue;
    // a tile is the button or holds it, and is grown by the next frame: one that is not never is
    const on = await tile.evaluate(async (t: HTMLElement) => {
      const grown = () => t.classList.contains("k-grown");
      if (!grown()) (t.matches("button") ? t : t.querySelector("button"))?.click();
      for (let f = 0; f < 3 && !grown(); f++) await new Promise(requestAnimationFrame);
      return grown();
    });
    if (!on) continue;
    grew++;
    const what = `tile ${i} «${(await tile.textContent())?.slice(0, 20)}»`;
    const variant = await tile.evaluate((t) => t.matches(".k-variant"));
    const found = (await joinsAlong(page, tile)).filter((f) => {
      const known = variant && KNOWN.find((k) => k.test(f));
      if (known) seen.add(known);
      return !known;
    });
    expect.soft(found, what).toEqual([]);
  }
  // 159 on 2 Jan; it pressed only the tiles that hold a button, 100, and was green all the same
  expect(grew, "tiles that grow in the gallery").toBeGreaterThan(150);
  expect(KNOWN.filter((k) => !seen.has(k)).map(String), "mended: out of KNOWN").toEqual(
    [],
  );
});

test("an opened day comes whole in sight; slid out of it, it stands at the row's edge with its month (PAT-13, W-219)", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/kit");
  const days = page.locator('[data-state="days-often"]');
  const row = days.locator(".k-timerow");
  await expect.poll(() => row.evaluate((r) => r.scrollLeft)).toBeGreaterThan(100);
  const cell = days.locator('.k-timeday[data-day="2026-12-16"]');
  // half out of the row at its end, then opened
  await cell.evaluate((c: HTMLElement) => {
    const r = c.closest(".k-timerow")!;
    r.scrollLeft = c.offsetLeft + c.offsetWidth / 2 - r.clientWidth;
  });
  await cell.evaluate((c: HTMLElement) => c.click());
  await expect(cell).toHaveClass(/opened/);
  const past = () =>
    cell.evaluate((c) => {
      const [a, b] = [c, c.closest(".k-timerow")!].map((e) => e.getBoundingClientRect());
      return Math.max(b!.left - a!.left, a!.right - b!.right);
    });
  await expect.poll(past).toBeLessThanOrEqual(0.5);
  const over = cell.locator("small");
  await expect(over).toHaveText("mer");
  const stood = await row.evaluate((r) => r.scrollLeft);
  for (const end of [0, 99_999]) {
    await row.evaluate((r, x) => void (r.scrollLeft = x), end);
    await expect(over).toHaveText("dic");
    expect(await past(), "whole at the row's edge").toBeLessThanOrEqual(0.5);
    expect(await joinsAlong(page, cell)).toEqual([]);
  }
  await row.evaluate((r, x) => void (r.scrollLeft = x), stood);
  await expect(over).toHaveText("mer");
});

test("conformity: every fact in a tile, two lines at most, nothing over a drawing, one head a section, tiles in line (VIS-111, VIS-110, VIS-06, VIS-63; W-12)", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const base = baseline();
  // the gallery too (W-12, VIS-111): every piece as it stands there, in the states it shows —
  // nothing opened by the test, the gallery opens what it means to show
  for (const url of [...PLACES, "/kit"])
    for (const level of url === "/oggi" ? [0, 1, 2] : url === "/kit" ? [0] : [0, 1]) {
      await openAll(page, url, level);
      // the holds' bench is pressed (`holds.spec.ts`), no drawing anyone sees
      await page.evaluate(() => document.querySelector("#tenuti")?.remove());
      const key = info.project.name + " " + url + (level ? " open " + level : "");
      base.judge(key, await measured(page));
    }
  base.save();
});

// The guard itself: made-up markup, each rule broken once, and the same row whole.
test("conformity: a loose word, a third line, a tile in a tile, words over a drawing and a head that differs are caught (VIS-111)", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "360", "the same at every width");
  const T = "background: rgb(80 80 80 / 0.5); padding: 4px; display: inline-block";
  const box = (head: string, body = "") =>
    `<div class="k-row"><div class="k-shape"><div class="k-box" style="position: relative; background: #111">
      <div class="k-top">${head}</div>${body}</div></div></div>`;
  const title = (style = T) => `<span class="k-title" style="${style}">Passi</span>`;
  const rules = async (...rows: string[]) => {
    await page.setContent(
      `<main class="k-page"><section class="k-section"><h2>Prova</h2>${rows.join("")}</section></main>`,
    );
    const r = await page.evaluate(measureConformity);
    return Object.entries(r).flatMap(([rule, cases]) => cases.map(() => rule));
  };
  const whole = box(title(), `<p style="${T}">28.456<br />fino alle 15:03</p>`);
  expect(await rules(whole, whole), "a tiled row").toEqual([]);
  expect(await rules(box(title() + "<span>Mercoledì 23</span>"))).toEqual(["text"]);
  // a head's own name too, as a plain row's
  expect(await rules(box(title("")))).toEqual(["text"]);
  const three = `<p style="${T}">Passi<br />28.456<br />15:03</p>`;
  expect(await rules(box(title(), three))).toEqual(["lines"]);
  const button = `<span style="${T}"><button style="${T}">Scegli</button></span>`;
  expect(await rules(box(title() + button))).toEqual(["inner"]);
  // P-129: a shape round two things to press or more is a group, never their tile
  const rows = (ground: string, names: string[]) =>
    `<div class="unlisted" style="background: #222">${names.map((n) => `<button style="display: block; border: 0; background: ${ground}">${n}</button>`).join("")}</div>`;
  expect(await rules(rows("none", ["Mela", "Riso"]))).toEqual(["group", "group"]);
  expect(await rules(rows("none", ["Mela", "Riso", "Noci"]))).toEqual([
    ...["group", "group", "group"],
    "lines",
  ]);
  expect(await rules(rows("#444", ["Mela", "Riso", "Noci"])), "each its own").toEqual([]);
  // a number between its − and + is one thing, two such numbers on one shape are two
  const plain = "border: 0; background: none";
  const step = `<span><button style="${plain}">−</button><button style="${plain}">80 g</button><button style="${plain}">+</button></span>`;
  expect(await rules(`<div style="background: #222">${step}</div>`), "one").toEqual([]);
  const two = await rules(`<div style="background: #222">${step}${step}</div>`);
  expect(two, "two").toEqual(Array(6).fill("group"));
  // the field over a number being typed is that number; over nothing, it is another
  const typed = (left: number) =>
    `<div style="background: #222; position: relative; height: 40px"><span>Peso</span><button style="${plain}; position: absolute; left: 60px; width: 60px">80 g</button><input class="k-misin" style="position: absolute; left: ${left}px; width: 60px" /></div>`;
  expect(await rules(typed(60)), "typed").toEqual([]);
  expect(await rules(typed(200)), "beside").toEqual(["group", "group"]);
  // a name cut with «…» covers its window alone, before `RollText` takes it as after
  const cut = (inner: string) =>
    `<p style="${T}; display: flex; width: 90px"><span style="width: 40px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap">${inner}</span><span class="k-glyph"><svg width="20" height="20"><circle cx="10" cy="10" r="10" /></svg></span></p>`;
  expect(await rules(box(title(), cut("Caffè Decaffeinato Lungo"))), "cut").toEqual([]);
  expect(await rules(box(title(), cut("<b>Caffè Decaffeinato</b>"))), "in it").toEqual(
    [],
  );
  const spilt = cut("Caffè Decaffeinato Lungo").replace("overflow: hidden;", "");
  expect(
    await rules(box(title(), spilt.replace("text-overflow: ellipsis;", ""))),
  ).toEqual(["art", "out"]);
  const off = box(title(T + "; margin-left: 20px"));
  expect(await rules(whole, whole, off)).toEqual(["heads"]);
  // a long name on its way sideways (`RollText`) starts where it rests
  const long = box(
    `<span class="k-title" data-roll="" style="${T}; width: 40px; overflow: hidden; white-space: nowrap">Palestra, serie per serie</span>`,
  );
  await rules(long, long, long);
  await page.evaluate(() => (document.querySelector("[data-roll]")!.scrollLeft = 20));
  const rolled = await page.evaluate(measureConformity);
  expect(rolled.heads, "a name while it rolls").toEqual([]);
  // two tiles one under the other, 6 px off: caught, but not where the upper one's row slides
  const tile = (width: number, left = 0) =>
    `<span style="flex: none; box-sizing: border-box; width: ${width}px; height: 40px; margin-left: ${left}px; background: rgb(80 80 80 / 0.5)"></span>`;
  const row = (tiles: string) =>
    `<div style="display: flex; gap: 4px; width: 240px; overflow-x: auto; margin-bottom: 4px">${tiles}</div>`;
  const columns = async (upper: string) => {
    await rules(box(title(), row(upper) + row(tile(100))));
    const found: string[] = await page.evaluate(siblingsInPage, 24);
    return found.filter((c) => c.startsWith("column off"));
  };
  expect(await columns(tile(94, 6)), "a still pair").toHaveLength(1);
  expect(await columns(tile(94, 6) + tile(200)), "in a row that slides").toEqual([]);
  // a column that ends over its neighbour's foot: caught, but not one made by chance of a tile of a
  // row that slides and the key under that row
  const empty = async (drawn: string) => {
    await rules(box(title(), drawn));
    const found: string[] = await page.evaluate(siblingsInPage, 24);
    return found.filter((c) => c.startsWith("empty space"));
  };
  const pile = `<div style="display: flex; flex-direction: column; gap: 4px">${tile(100)}${tile(100)}</div>`;
  expect(await empty(row(pile + tile(100))), "a real column").toHaveLength(1);
  expect(await empty(row(pile + tile(100) + tile(200))), "in a sliding row").toHaveLength(
    1,
  );
  const rowsOf = (more: string) =>
    empty(row(tile(100) + tile(100) + more) + row(tile(100)));
  expect(await rowsOf(""), "two still rows").toHaveLength(1);
  expect(await rowsOf(tile(200)), "the upper row slides").toEqual([]);
});

// What a tile's look says against what it is (`ui-edges.mjs`): each rule broken once, and the same kept.
test("edges: a press with no edge, a fact with one, a chosen one not in the accent are caught (VIS-40, VIS-85)", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "360", "the same at every width");
  const bad = async (body: string) => {
    await page.setContent(
      `<style>:root { --ink: #e8eee9; --herb: #74cd9d; --warn: #eca66b; --tomato: #f69c8a }
        button { border: 0; background: none; font: inherit } .t { background: rgb(232 238 233 / 0.06); padding: 8px }
        .e { box-shadow: inset 0 0 0 1px rgb(232 238 233 / 0.13) } .w { background: #e8eee9; color: #111 }
        .g { background: rgb(116 205 157 / 0.2); box-shadow: inset 0 0 0 1px rgb(116 205 157 / 0.5) }
        .b::before { content: ""; position: absolute; inset: 0; border: 1px solid rgb(232 238 233 / 0.13) }
        .c::after { content: ""; position: absolute; right: 0; bottom: 0; width: 9px; height: 9px; border: 1px solid #fff }
      </style><main class="k-page" style="background: #111">${body}</main>`,
    );
    return (await page.evaluate(edgesInPage)).map((r) => r.bad);
  };
  const key = (c: string, more = "") => `<button class="${c}" ${more}>Costo</button>`;
  expect(await bad(key("t"))).toEqual(["press, no edge"]);
  expect(await bad(key("t e"))).toEqual([""]);
  expect(await bad(key(""))).toEqual(["press, no tile"]);
  // the edge drawn by a piece laid over it is one; the mark in a corner is none
  expect(await bad(key("t b", 'style="position: relative"'))).toEqual([""]);
  expect(await bad(key("t c", 'style="position: relative"'))).toEqual(["press, no edge"]);
  // the shape round it is its tile, and not once it stands round two
  expect(await bad(`<div class="t e">${key("")}</div>`)).toEqual([""]);
  expect(await bad(`<div class="t e">${key("")}${key("")}</div>`)).toEqual(
    Array(2).fill("press, no tile"),
  );
  // a value typed in its pill: the pill has the edge, its tile none
  const pill = `<div class="t">Peso <button><span class="t e">80 g</span></button></div>`;
  expect(await bad(pill)).toEqual([""]);
  expect(await bad(`<p class="t">80 g</p>`)).toEqual([""]);
  expect(await bad(`<p class="t e">80 g</p>`)).toEqual(["fact, an edge"]);
  const on = 'aria-pressed="true"';
  expect(await bad(key("t g", on))).toEqual([""]);
  expect(await bad(key("t w", on))).toEqual(["chosen, ground ink, edge none"]);
  expect(await bad(key("t g"))).toEqual(["the accent, not chosen"]);
});

// The empty account above hides what a full page shows: every kind of page, a detail's too, on a
// made-up account, as it opens and with its boxes open. Not at 390: 320 and his 360 bound it.
test("conformity: every page, full (VIS-111)", async ({ browser }, info) => {
  test.skip(info.project.name === "390", "measured at 320 and 360");
  test.setTimeout(600_000);
  const base = baseline();
  const page = await mine(browser, info.project.use.viewport!);
  for (const [kind, url] of Object.entries(PAGES)) {
    const key = `${info.project.name} full ${kind}`;
    const answer = await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    // a page gone (404) would be measured as a clean one
    expect.soft(answer?.status(), kind).toBe(200);
    await expect.soft(page.locator(".k-page, .k-sheet").first(), kind).toBeVisible();
    await still(page, 250);
    base.judge(key, await measured(page));
    if (!(await openBoxes(page))) continue;
    await still(page, 250);
    base.judge(key + " open", await measured(page));
  }
  // «Il giorno» at each of its levels; last, since the level is kept
  for (const level of [0, 1, 2]) {
    await openAll(page, "/oggi", level);
    base.judge(`${info.project.name} full /oggi level ${level}`, await measured(page));
  }
  base.save();
  await page.context().close();
});

// Its row shows only with the phone app's hand (W-233), so no address reaches it: a made-up file.
test("conformity: Impostazioni with the smartband read (VIS-111, W-233)", async ({
  browser,
}, info) => {
  test.skip(info.project.name === "390", "measured at 320 and 360");
  const base = baseline();
  const page = await mine(browser, info.project.use.viewport!, {
    userAgent: SMARTBAND.userAgent,
  });
  await giveBand(page.context());
  // what the row sends is not written: the account is every page's, measured as it was made
  await page.route("**/*", (r) =>
    r.request().headers()["next-action"] ? r.abort() : r.fallback(),
  );
  await page.goto("/profilo");
  const row = page.locator(".k-row", {
    has: page.locator(".k-title", { hasText: /^Smartband$/ }),
  });
  await expect(
    row,
    "the Smartband row is not on /profilo: nothing of it was measured (bandUser, app/_server/band.ts)",
  ).toBeVisible();
  // read, it stands shut: opened by its head; nothing was sent, so nothing is said to be saved
  await expect(row.getByText("non salvato"), "the file was not read").toBeVisible();
  await row.locator(".k-top").click();
  await expect(row.getByText(SMARTBAND.shows), "its day is not shown").toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await still(page);
  base.judge(`${info.project.name} full /profilo smartband read`, await measured(page));
  base.save();
  await page.context().close();
});

// Said in Oggi itself, only in the phone app and only while the file is not read (BD-44).
test("conformity: Oggi with the smartband's file never chosen (VIS-111, W-233)", async ({
  browser,
}, info) => {
  test.skip(info.project.name === "390", "measured at 320 and 360");
  const base = baseline();
  const page = await mine(browser, info.project.use.viewport!, {
    userAgent: SMARTBAND.userAgent,
  });
  await giveBand(page.context(), "none");
  await page.goto("/oggi");
  const day = page.locator("[aria-label='La giornata']");
  await expect(day.getByText("nessun file scelto")).toBeVisible();
  await expect(
    day.getByRole("button", { name: "Scegli il file della smartband" }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await still(page);
  // Oggi itself with the band's two pieces in it: its own known cases, not one more
  base.judge(`${info.project.name} full /oggi`, await measured(page));
  base.save();
  await page.context().close();
});
