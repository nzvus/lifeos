// VIS-04, PAT-01: every place keeps one gap between its cards, no frames, and nothing stuck to
// the bottom covers anything else, at 390 and 320 px (one project each). His 14 Nov: «il
// padding è fatto male… alcune cose hanno i contorni altre no… non esistono tool appositi?».
import { expect, test, type Page } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import {
  measureBoxLines,
  measureConformity,
  measureHeads,
  measureLayout,
} from "./layout";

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
// out of it — the baseline only shrinks, like lint's (CONFORMITY_UPDATE=seed writes a new place).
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
  await page.evaluate(() => document.fonts.ready);
  if (level > 0)
    for (let i = 0; i < 40; i++) {
      const closed = page.locator('main button.k-head[aria-expanded="false"]').first();
      if (!(await closed.count())) break;
      await closed.click();
    }
  await page.waitForTimeout(700);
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

test("conformity: no free text, no action after a list, rows fill, no scrollbar or arrow, nothing spills (VIS-111, VIS-110, VIS-06, VIS-63; W-12)", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const base: Record<string, string[]> = JSON.parse(readFileSync(BASELINE, "utf8"));
  // the gallery too (W-12, VIS-111): every piece as it stands there, in the states it shows —
  // nothing opened by the test, the gallery opens what it means to show
  for (const url of [...PLACES, "/kit"])
    for (const level of url === "/oggi" ? [0, 1, 2] : url === "/kit" ? [0] : [0, 1]) {
      await openAll(page, url, level);
      const r = await page.evaluate(measureConformity);
      const now = Object.entries(r)
        .flatMap(([rule, cases]) => cases.map((c) => rule + ": " + c))
        .sort();
      const key = info.project.name + " " + url + (level ? " open " + level : "");
      if (process.env.CONFORMITY_UPDATE) {
        // the baseline only shrinks: a new case is fixed, never written in; `seed` writes only
        // a page or level it does not hold yet (a new place measured)
        const seed = process.env.CONFORMITY_UPDATE === "seed" && !(key in base);
        const kept = base[key] ?? [];
        const added = now.filter((c) => !kept.includes(c));
        expect.soft(seed ? [] : added, key + ": new cases").toEqual([]);
        base[key] = seed ? now : now.filter((c) => kept.includes(c));
        if (!base[key]!.length) base[key] = [];
        continue;
      }
      expect
        .soft(
          now.filter((c) => !(base[key] ?? []).includes(c)),
          key + ": new cases (fix them; the baseline only shrinks)",
        )
        .toEqual([]);
    }
  if (process.env.CONFORMITY_UPDATE)
    writeFileSync(
      BASELINE,
      JSON.stringify(Object.fromEntries(Object.entries(base).sort()), null, 2) + "\n",
    );
});
