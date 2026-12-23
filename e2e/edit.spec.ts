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
  // … and a long choice with its words, whose row was 19 px higher than the values' (W-251)
  expect(choices, "rows turned into their choices").toBeGreaterThanOrEqual(1);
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
