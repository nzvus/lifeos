// Every edit in a tile (change 2026-12-05-edit-engine, rules R1 and R2; his W-134, 5 Dec):
// while a value is changed nothing moves and no word appears. Every editor of the `/kit`
// gallery is opened and measured, at 390 and 320 px (one project each). What breaks the rule
// today is in `edit-baseline.json`, which only shrinks: step 5 of the change empties it.
import { expect, test } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { measureEdits } from "./edit";

const BASELINE = "e2e/edit-baseline.json";

test("an edit in a tile moves nothing and adds no word (PAT-13; W-134)", async ({
  page,
}, info) => {
  test.setTimeout(240_000);
  const base: Record<string, string[]> = JSON.parse(readFileSync(BASELINE, "utf8"));
  await page.goto("/kit");
  await page.waitForLoadState("networkidle");
  const { editors, fields, choices, found } = await page.evaluate(measureEdits);
  // the gallery holds every editor (kit.md): none found means the selectors went stale
  expect(editors, "editors found in the gallery").toBeGreaterThanOrEqual(10);
  // … and the values typed where they stand, each measured under a pixel (W-251)
  expect(fields, "values typed in place in the gallery").toBeGreaterThanOrEqual(10);
  // … and a long choice with its words: the same tile, grown (PAT-13)
  expect(choices, "tiles grown to show their choices").toBeGreaterThanOrEqual(1);
  const key = info.project.name;
  if (process.env.EDIT_UPDATE) {
    // `seed` writes a width the file does not hold yet; else the baseline only loses cases
    const seed = process.env.EDIT_UPDATE === "seed" && !(key in base);
    const kept = base[key] ?? [];
    expect
      .soft(seed ? [] : found.filter((c) => !kept.includes(c)), key + ": new cases")
      .toEqual([]);
    base[key] = seed ? found : found.filter((c) => kept.includes(c));
    writeFileSync(
      BASELINE,
      JSON.stringify(Object.fromEntries(Object.entries(base).sort()), null, 2) + "\n",
    );
    return;
  }
  expect(
    found.filter((c) => !(base[key] ?? []).includes(c)),
    key + ": an edit moves something or adds a word (fix it; the baseline only shrinks)",
  ).toEqual([]);
});

test("a field placed styles the page once, not once a property (PAT-13, W-280)", async ({
  page,
}) => {
  await page.goto("/kit");
  await page.waitForFunction(() => {
    const open = [...document.querySelectorAll<HTMLElement>(".k-misin")];
    return open.length > 0 && open.every((f) => f.style.left !== "");
  });
  await page.waitForLoadState("networkidle");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Performance.enable");
  const styled = async () =>
    (await cdp.send("Performance.getMetrics")).metrics.find(
      (m) => m.name === "RecalcStyleCount",
    )!.value;
  /** The page's stylings while every open field is placed `times` times. */
  const placed = async (times: number) => {
    const before = await styled();
    const fields = await page.evaluate((times) => {
      const open = [...document.querySelectorAll<HTMLElement>(".k-misin")];
      for (let i = 0; i < times; i++) {
        // as one just opened: placed again by the scroll, every property anew
        for (const f of open) f.removeAttribute("style");
        window.dispatchEvent(new Event("scroll"));
      }
      return open.length;
    }, times);
    return { fields, count: (await styled()) - before };
  };
  // what the page styles by itself meanwhile, more on a slow runner, is in both (1 Jan)
  const few = await placed(10);
  const many = await placed(40);
  expect((many.count - few.count) / 30 / many.fields).toBeLessThan(3);
});
