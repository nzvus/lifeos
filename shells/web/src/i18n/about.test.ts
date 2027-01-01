// The «cos'è» coverage (Q-304 (a), Q-316 (a)): every thing the code declares has a text in
// `about.ts` (the score criteria in `judgements.ts`, four plan fields in `plan.ts`), or stands in
// `about-baseline.json`, which only shrinks: a new thing with no text fails here.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { BLOCK_WHEN, CATALOG_TYPES, ROUTE_MODES } from "@lifeos/core/kinds/catalog";
import { BUILTIN_KINDS, MEAL_ROLES } from "@lifeos/core/kinds/builtins";
import { KINDS } from "@lifeos/core/food/kinds";
import { COMPOUND_FIELDS } from "@lifeos/core/food/compounds";
import { MICROS } from "@lifeos/core/engines/targets/micros";
import { EQUIPMENT, GUIDES, MUSCLES, SIDES } from "@lifeos/core/engines/training";
import { ICONS, MACRO_KINDS } from "@lifeos/kit";
import { ABOUT, ABOUT_FOR_KIT } from "./about";
import { MODEL_WORDS } from "./judgements";
import { food as foodWords } from "./food";
import { plan } from "./plan";
import { EQUIPMENT_WORDS, PATTERN_WORDS, SIDES_WORDS } from "./training";
import { MUSCLE_WORDS } from "@/features/training/present";
import baseline from "./about-baseline.json";

/** The food fields every food carries (catalog.ts `LABEL_FIELDS`, and NOVA). */
const BASE = [
  "kcal",
  "protein",
  "carbs",
  "sugars",
  "fat",
  "saturatedFat",
  "fibre",
  "salt",
  "nova",
];
/** The body's measures: the weigh-in's and the measurements' fields. */
const MEASURES = new Set(["weigh_in", "measurements"]);

/** Every declared thing, by `<family>:<key>`; put-away types and entries are not offered (MOD-02). */
function declared(): string[] {
  const out: string[] = [];
  const add = (family: string, keys: readonly string[]) =>
    out.push(...keys.map((k) => family + ":" + k));
  const types = CATALOG_TYPES.filter((t) => !t.away);
  const kinds = BUILTIN_KINDS.filter((k) => !k.away);
  add(
    "type",
    types.map((t) => t.key),
  );
  add(
    "kind",
    kinds.map((k) => k.key),
  );
  add("group", Object.keys(ICONS.foodGroups));
  const origin = CATALOG_TYPES.find((t) => t.key === "food")!.fields.find(
    (f) => f.key === "origin",
  )!;
  add("origin", origin.choices!);
  // the four classes `checkFood` takes
  add("nova", ["1", "2", "3", "4"]);
  add("nutrient", [
    ...BASE,
    ...Object.entries(KINDS).flatMap(([m, ks]) => ks.map((k) => m + "_" + k)),
    ...MICROS,
    ...COMPOUND_FIELDS,
  ]);
  add("pattern", Object.keys(GUIDES));
  add("equipment", EQUIPMENT);
  add("sides", SIDES);
  add("muscle", MUSCLES);
  add("role", MEAL_ROLES);
  add("routeMode", ROUTE_MODES);
  add("blockWhen", BLOCK_WHEN);
  // a set's values: the columns reps, load_kg, rir of `core/db/schema/facts.ts` (W-115)
  add("serie", ["reps", "load", "rir"]);
  // the foot's counts (Q-376 (a)): the set's `warmup` column, and how many set to do
  add("serie", ["warmups", "count"]);
  // a count of one side (Q-434 (a)): the set's `side` column (TR-13)
  add("serie", ["side"]);
  // the live gym chart's parts (Q-375 (a)): the trend's lines, the second view's blocks (its
  // three marks' legend went with PAT-115: a bar's own tap says them, `live-says.ts`)
  add("chart", [
    "forza",
    "volume",
    "voto",
    "sessions",
    "week",
    "today",
  ]);
  // the session's own: «come ti senti», the entry value «readiness» (`core/training/write.ts`)
  add("session", ["readiness"]);
  const named = new Set(BASE);
  for (const k of kinds)
    for (const f of k.fields ?? [])
      if (!f.internal && !named.has(f.key))
        out.push((MEASURES.has(k.key) ? "measure:" : "field:" + k.key + ".") + f.key);
  for (const t of types)
    for (const f of t.fields)
      if (!f.internal && !named.has(f.key)) out.push("field:" + t.key + "." + f.key);
  for (const [m, w] of Object.entries(MODEL_WORDS))
    for (const p of Object.keys(w.parts)) out.push("criterion:" + m + "." + p);
  return [...new Set(out)].sort();
}

/** The texts said elsewhere: a criterion's `why`, plan's `help` on a cycle's and a blocco's fields. */
function said(key: string): boolean {
  if (ABOUT[key]) return true;
  const [family, rest = ""] = key.split(":") as [string, string];
  if (family === "criterion") {
    const [m, p] = rest.split(".") as [string, string];
    return Boolean(MODEL_WORDS[m]?.parts[p]?.why);
  }
  if (family === "field") {
    const [owner, f] = rest.split(".") as [string, string];
    const help: Record<string, Record<string, string>> = {
      cycle: plan.cycle.help,
      block: plan.block.help,
    };
    return Boolean(help[owner]?.[f]);
  }
  return false;
}

describe("the «cos'è» texts (Q-304 (a), PAT-112)", () => {
  it("every text belongs to a declared thing, says both halves, and keeps to a tile", () => {
    const all = new Set(declared());
    for (const [k, a] of Object.entries(ABOUT)) {
      expect(all.has(k), k).toBe(true);
      expect(a.what.trim(), k).not.toBe("");
      expect(a.touches.trim(), k).not.toBe("");
      // two lines shut at 360 px, the whole on a second tap (Q-235 (a)): kept short
      expect(a.what.length + a.touches.length, k).toBeLessThanOrEqual(240);
    }
  });

  it("PAT-51: a tile says the thing's name first, so no text begins with it; a nutrient has its own", () => {
    const group = Object.entries(ICONS.foodGroups).map(([k, g]) => ["group:" + k, g[0]]);
    const words = Object.entries({
      pattern: PATTERN_WORDS,
      equipment: EQUIPMENT_WORDS,
      sides: SIDES_WORDS,
      origin: foodWords.brands.facts.origins,
      nova: foodWords.brands.facts.novas,
      muscle: MUSCLE_WORDS,
    }).flatMap(([f, w]) => Object.entries(w).map(([k, l]) => [f + ":" + k, l]));
    const named = Object.entries(ABOUT).flatMap(([k, a]) =>
      a.name ? [[k, a.name]] : [],
    );
    expect(named.length).toBe(
      Object.keys(ABOUT).filter((k) => k.startsWith("nutrient:")).length,
    );
    const bare = (t: string) =>
      t.toLowerCase().replace(/^(il|lo|la|i|gli|le|un|una|l'|un')\s*/, "");
    const twice = [...group, ...words, ...named].filter(([k, name]) => {
      const text = ABOUT[k!]?.what;
      const own = bare(name!.split(" (")[0]!);
      return (
        text &&
        bare(text).startsWith(own) &&
        !/^\p{L}/u.test(bare(text).slice(own.length))
      );
    });
    expect(twice).toEqual([]);
  });

  it("each kind the kit's macro columns draw finds its text under the key it asks", () => {
    // `MacroColumns` asks «nutrient:<macro>_<kind>» in the kit's names (fiber, not fibre)
    const asked = Object.entries(MACRO_KINDS).flatMap(([m, kinds]) =>
      kinds.filter(([k]) => k !== "none").map(([k]) => "nutrient:" + m + "_" + k),
    );
    expect(asked.length).toBe(18);
    expect(asked.filter((k) => !ABOUT_FOR_KIT[k])).toEqual([]);
  });

  it("W-116: every text has its «?», to a criterion «Come valutiamo» shows; none where none reads it", () => {
    const unread = Object.keys(ABOUT).filter((k) => ABOUT[k]!.judged === null);
    expect(unread.sort()).toEqual([
      "kind:vitals",
      "nova:1",
      "nova:2",
      "nova:3",
      "nova:4",
      "origin:animal",
      "origin:mixed",
      "origin:plant",
    ]);
    for (const [k, a] of Object.entries(ABOUT_FOR_KIT)) {
      if (unread.includes(k)) {
        expect(a.how, k).toBeUndefined();
        continue;
      }
      const m = /modello=(\w+)#c-(\w+)$/.exec(a.how ?? "");
      expect(m, k).not.toBeNull();
      expect(MODEL_WORDS[m![1]!]?.parts[m![2]!], k).toBeDefined();
    }
  });

  it("each declared thing without a text is in the baseline, and the baseline only shrinks", () => {
    const missing = declared().filter((k) => !said(k));
    // On a failure: a new thing → write its text in about.ts; a text written →
    // ABOUT_SAVE=1 npx vitest run shells/web/src/i18n/about.test.ts
    if (process.env.ABOUT_SAVE)
      fs.writeFileSync(
        path.join(import.meta.dirname, "about-baseline.json"),
        JSON.stringify(missing, null, 2) + "\n",
      );
    else expect(missing).toEqual(baseline);
  });
});
