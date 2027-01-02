/**
 * features/day/details.ts — what an entry's box shows when it opens (the
 * boards: «si apre come ogni riquadro»), for every kind: the numbers in
 * tiles, then lines — a session's exercises with their sets, a meal's foods
 * with their amounts, the times — then where it comes from (typed, from a
 * model, estimated) and the note. Pure: tested without a browser.
 */
import { hasLines, hasParts } from "@lifeos/core/kinds/traits";
import { F, groupedField } from "@lifeos/kit";
import { common } from "@/i18n/common";
import type { DayItem } from "@lifeos/core/day";
import { plateOf } from "@lifeos/core/food/dish-weight";
import { costWords, entryCost } from "@lifeos/core/food/cost";
import { lineTotals } from "@lifeos/core/food/totals";
import { hasLinePreps, linePreps } from "@lifeos/core/food/states";
import { typedEstimate } from "@lifeos/core/food/meal";
import { lineGrams } from "@lifeos/core/food/meal-estimate";
import { CHOICES, FIELDS, keyWords, TAGS } from "./words";
import { inLibrary, isEaten } from "@lifeos/core/kinds";
import { comesAlone } from "@lifeos/core/plans/repeat-kind";
import { HEADLINE, SHOWN_ELSEWHERE } from "@/features/box/plan";
import { notAsked } from "./entry-form";
import { servedWords } from "./servings";
import { asideNum, asideOf } from "@lifeos/core/entries/aside";
import { numOf, storedServings } from "@lifeos/core/entries/stored";

export type Details = {
  /** `key`: the field it is, or «cost», «servings» — the slot its tile goes under (PAT-108). */
  stats: {
    key: string;
    label: string;
    value: string;
    /** Its stored number, when the tile is one he can change where it is (his §311). */
    num?: number;
    /** A whole number (steps, ml): «12.000» typed is twelve thousand (door-7). */
    whole?: true;
    /** Minutes, kcal: «1.000» typed is a thousand too, its decimals kept (door-7). */
    grouped?: true;

    /**
     * A yes/no or a choice he can change where it is (Q-51 (a); Q-386 (a)): its value and its
     * options; `bool`, the yes/no saved as true or false.
     */
    choice?: {
      value: string;
      options: { value: string; label: string }[];
      bool: boolean;
      /** Not set yet: «—» first, a tap sets it (Q-387 (a)). */
      unset?: boolean;
    };
    /** Its drawing behind and its family's colour (W-125 A); `quiet` when «no» or not set. */
    drawn?: { field: string; fam: string; quiet: boolean };
  }[];
  /** `href`: the food open in the Library (his §241 (g), §369). */
  lines: {
    label: string;
    value: string;
    href?: string;
    /** An eaten entry's line: its id, its amount as shown (× porzioni) and unit — typed in place. */
    edit?: {
      id: string;
      amount: number;
      unit: string;
      servings: number;
      /** An estimate's line (Q-281 (a)): its amount is not typed, it reads its kcal. */
      mealEstimate?: boolean;
      /** Its food, brand and pack, for the «marca · confezione» drop-down (Q-238 (a)). */
      item: string | null;
      product: string | null;
      pack: string | null;
      /** Its preps, when it carries them (Q-332 (a)); none: logged before them. */
      stati?: readonly string[];
    };
    /** Its cost in cents (× porzioni), when priced: its share of the meal's (W-40 zone 5). */
    cents?: number;
  }[];
  /** A rough food's typed line, set aside for the foods in its place (W-56): its name and kcal. */
  aside?: { name: string; shown: string };
  /** A rough food's weight, all its porzioni (W-56); null: not known. */
  grams?: number | null;
  /** The saved meal it is of, one of its dish's ricette or not (MOD-21), by id. */
  way?: string;
  /** The name it has of its own, of no saved meal: typed in its box. */
  named?: string;
  /** Provenance and the note, in words: a meal's «Contesto» door reads it. */
  foot: string;
  /**
   * What every entry has (OBJ-79), each apart, for its own tile (VIS-111): its note, its estimate
   * («80 %»), its origine when it says something, its context (ATT-144: «prima dell’allenamento»).
   */
  voce: { note?: string; estimate?: string; origin?: string; context?: string };
  /**
   * Its box does all its old page did (Q-387 (a)): every field a tile, the note a band — not a
   * session, an exercise, a movimento, a batch or a meal (their own pieces).
   */
  inPlace: boolean;
};

/**
 * An origine worth a tile: «importato» is how v1's data arrived (51 of his 84 entries on the old
 * third box), «typed» is every entry — neither says anything about this one.
 */
const ORIGIN_SAYS = new Set(["quick", "timer", "device", "template", "derived"]);
const SOURCE_WORDS: Record<string, string> = {
  typed: "",
  quick: "aggiunto al volo",
  timer: "dal timer",
  device: "da un dispositivo",
  import: "importato",
  template: "da una scheda",
  derived: "calcolato",
};
/** The field types a tile changes in place: `setEntryNum` takes these. */
const EDITED = new Set(["number", "integer", "scale"]);

/** «9, 9, 5 × 60 kg · 7 × 55 kg»: the working sets in order, the reps of a run at one load together. */
function setsText(sets: DayItem["sets"]): string {
  const runs: { load: string | null; reps: string[] }[] = [];
  for (const s of sets.filter((x) => !x.warmup)) {
    const reps =
      s.durationS !== null && s.reps === null
        ? F.clock(s.durationS)
        : String(s.reps ?? "?");
    const last = runs.at(-1);
    if (last && last.load === s.loadKg) last.reps.push(reps);
    else runs.push({ load: s.loadKg, reps: [reps] });
  }
  return runs
    .map(
      (r) =>
        r.reps.join(", ") + (r.load !== null ? " × " + F.num(Number(r.load), "kg") : ""),
    )
    .join(" · ");
}

function fieldValue(i: DayItem, key: string, v: unknown): string | null {
  const f = i.kind.fields.find((x) => x.key === key);
  if (!f || v === undefined || v === null || v === "") return null;
  if (typeof v === "boolean") return v ? "sì" : "no";
  if (f.type === "boolean") return v === "true" ? "sì" : "no";
  if (f.type === "choice") return CHOICES[key]?.[String(v)] ?? String(v);
  if (f.type === "scale") return F.n(Number(v), 0) + "/" + f.scale;
  if (f.type === "ref") return null;
  const n = numOf(v);
  if (n !== null && ["number", "integer", "duration"].includes(f.type))
    return F.num(n, f.unit ?? "");
  return typeof v === "string" ? v : null;
}

/**
 * Kinds whose fields are not tiles of their box: a session, its exercises, a movimento (their own
 * pieces), a batch (its lines). Every other entry shows every field it asks (Q-387 (a)).
 */
const WITH_OWN_FORM = new Set(["session", "session_exercise", "movement", "batch"]);

/** A field drawn behind its tile, in its family's colour (W-125 A; the kit's `fields` icons). */
const FIELD_FAM: Record<string, string> = {
  weightKg: "body",
  bodyFatPct: "body",
  waistCm: "body",
  hipCm: "body",
  neckCm: "body",
  abdomenCm: "body",
  fasted: "food",
  afterToilet: "water",
  afterTraining: "train",
};

/** The field types its box shows as tiles and changes where they are (Q-387 (a)). */
const IN_BOX = ["number", "integer", "scale", "boolean", "choice"];

/** A yes/no or a choice as a tile's drop-down (Q-51 (a)): its value and its options, in his words. */
function choiceOf(
  f: DayItem["kind"]["fields"][number],
  v: unknown,
): { choice?: NonNullable<Details["stats"][number]["choice"]> } {
  const unset = v === undefined ? { unset: true } : {};
  if (f.type === "boolean")
    return {
      choice: {
        ...unset,
        value: v === undefined ? "" : String(v === true || v === "true"),
        options: [
          { value: "true", label: "sì" },
          { value: "false", label: "no" },
        ],
        bool: true,
      },
    };
  if (f.type === "choice" && f.choices)
    return {
      choice: {
        ...unset,
        value: v === undefined ? "" : String(v),
        options: f.choices.map((c) => ({ value: c, label: CHOICES[f.key]?.[c] ?? c })),
        bool: false,
      },
    };
  return {};
}

/** A meal «stima» (FD-92) still missing its kcal or a macro: its numbers wait as tiles. */
export function estimateWaits(i: DayItem): boolean {
  const typed = typedEstimate(i.values, i.lines);
  return (
    !!typed &&
    ["kcal", "protein", "carbs", "fat"].some(
      (f) => typed.totals[f as "kcal"] === undefined,
    )
  );
}

/** `foods: false`: a meal's foods are shown elsewhere (its window's chips, L2). */
export function details(i: DayItem, { foods = true }: { foods?: boolean } = {}): Details {
  const stats: Details["stats"] = [];
  const lines: Details["lines"] = [];

  for (const [key, v] of Object.entries(i.values)) {
    if (SHOWN_ELSEWHERE.has(key)) continue;
    const value = fieldValue(i, key, v);
    const f = i.kind.fields.find((x) => x.key === key);
    const label = FIELDS[key] ?? f?.label;
    const n = f && EDITED.has(f.type) ? numOf(v) : null;
    // the head's own number first: open, its tile is where it is changed (R7, his §311)
    if (value !== null)
      stats[HEADLINE[i.kind.key] === key ? "unshift" : "push"]({
        key,
        label: label ?? keyWords(key),
        value,
        ...(n !== null ? { num: n } : {}),
        ...(f ? choiceOf(f, v) : {}),
      });
  }

  if (!WITH_OWN_FORM.has(i.kind.key) && !isEaten(i.kind.key)) {
    for (const f of i.kind.fields) {
      if (f.key in i.values || SHOWN_ELSEWHERE.has(f.key) || notAsked(i.kind.key, f.key))
        continue;
      if (!IN_BOX.includes(f.type)) continue;
      stats.push({
        key: f.key,
        label: FIELDS[f.key] ?? f.label ?? keyWords(f.key),
        value: "—",
        ...(EDITED.has(f.type) ? { num: NaN } : {}),
        ...choiceOf(f, undefined),
      });
    }
    // in the type's order, its own number first (as the round drew it, W-125)
    const at = (k: string) =>
      HEADLINE[i.kind.key] === k ? -1 : i.kind.fields.findIndex((f) => f.key === k) >>> 0;
    stats.sort((a, b) => at(a.key) - at(b.key));
  }
  for (const x of stats) {
    if (x.num !== undefined) {
      const f = i.kind.fields.find((y) => y.key === x.key);
      if (f?.type === "integer") x.whole = true;
      else if (f && groupedField(f)) x.grouped = true;
    }
    const fam = FIELD_FAM[x.key];
    if (fam) x.drawn = { field: x.key, fam, quiet: x.value === "no" || x.value === "—" };
  }

  if (hasLines(i.kind)) {
    const servings = storedServings(i);
    const plate = plateOf(i);
    // «senza prezzo» only in a meal where something has a price: else it would be every line.
    const anyPrice = entryCost(i.lines, servings).pricedKcal.gt(0);
    const guessed = i.values["estimated"] === true;
    for (const l of foods ? i.lines : []) {
      const kcal = lineTotals([l], servings)["kcal"];
      // an estimate's line: its 100 g holds the typed totals, an amount nobody weighed: it says
      // their kcal, never «stima» (the user's 24 Dec, over Q-281 (a))
      const estimate = guessed && l.itemId === null;
      const lineCost = entryCost([l], servings);
      lines.push({
        label: l.name || "Senza nome",
        value:
          (estimate
            ? kcal === undefined
              ? "—"
              : F.num(Math.round(Number(kcal)), "kcal")
            : F.num(Number(l.quantity) * Number(servings ?? "1"), l.unit) +
              (kcal !== undefined && Number(kcal) > 0
                ? " · " + F.n(Number(kcal), 0) + " kcal"
                : "")) +
          // Its cost (dossiers/costs.md §6), or that it has none when it has energy.
          (lineCost.missing.length > 0
            ? anyPrice
              ? " · senza prezzo"
              : ""
            : costWords(lineCost, true)
              ? " · " + costWords(lineCost, true)
              : ""),
        ...(l.itemId ? { href: inLibrary("cibi", l.itemId) } : {}),
        ...(lineCost.missing.length === 0 && lineCost.cents.gt(0)
          ? { cents: lineCost.cents.toNumber() }
          : {}),
        edit: {
          id: l.id,
          amount: +(Number(l.quantity) * Number(servings ?? "1")).toFixed(2),
          unit: l.unit,
          servings: Number(servings ?? "1"),
          item: l.itemId,
          product: l.productId,
          pack: l.formatId ?? null,
          ...(hasLinePreps(l.values) ? { stati: linePreps(l.values) } : {}),
          ...(estimate ? { mealEstimate: true } : {}),
        },
      });
    }
    const paid = numOf(i.values["priceCents"]);
    const cost = costWords(entryCost(i.lines, servings, paid));
    if (cost) stats.push({ key: "cost", label: "Costo", value: cost });
    if (servings !== null && Number(servings) !== 1)
      stats.push({
        key: "servings",
        label: common.slots["servings"] ?? "",
        value: plate ? servedWords(servings, plate) : F.n(Number(servings), 2),
      });
  }

  // a meal «stima» of one line with no food (FD-92, Q-277 (a)): its label numbers, each a tile
  // typed where it is (PAT-13), «—» while unknown, kcal first; the total of its porzioni, as its
  // head and its box say it and as it is saved (estimates-3)
  const typed = typedEstimate(i.values, i.lines);
  if (typed) {
    const sums = typed.totals;
    const times = Number(storedServings(i)) || 1;
    for (const [f, label, unit] of [
      ["kcal", "Kcal", "kcal"],
      ["protein", "Proteine", "g"],
      ["carbs", "Carboidrati", "g"],
      ["fat", "Grassi", "g"],
    ] as const) {
      const v = sums[f] === undefined ? NaN : Number(sums[f]) * times;
      stats.push({
        key: "stima:" + f,
        label,
        value: Number.isNaN(v) ? "—" : F.num(v, unit),
        num: v,
        ...(f === "kcal" ? { grouped: true as const } : {}),
      });
    }
  }

  if (hasParts(i.kind))
    for (const c of i.children) {
      const sets = setsText(c.sets);
      lines.push({ label: c.item?.name ?? "Esercizio", value: sets || "nessuna serie" });
    }

  // no «Orario» line: the rail says its time; no «previsto» / «saltato»: the box's shape says
  // it (VIS-22) — the word alone stood as a ghost tile in an open meal (his 30 Nov photo).
  // Rule 3: a channel never repeats another.
  const foot = [
    SOURCE_WORDS[i.source] ?? "",
    Number(i.confidence) < 1
      ? "stima (affidabilità " + F.num(Number(i.confidence) * 100, "%") + ")"
      : "",
    i.note,
  ]
    .filter(Boolean)
    .join(" · ");
  const entry: Details["voce"] = {
    ...(i.note ? { note: i.note } : {}),
    ...(Number(i.confidence) < 1
      ? { estimate: F.num(Number(i.confidence) * 100, "%") }
      : {}),
    // foods or a kind alone of a blocco: their «Ripeti» key says it (PL-44, rule 03: nothing twice)
    ...(ORIGIN_SAYS.has(i.source) &&
    !(i.blockId && (hasLines(i.kind) || comesAlone(i.kind)))
      ? { origin: SOURCE_WORDS[i.source]! }
      : {}),
    ...(i.tags.length > 0
      ? { context: i.tags.map((t) => TAGS[t] ?? t).join(" · ") }
      : {}),
  };
  // a rough food's line, set aside for the foods in its place (W-56): nothing typed, no tile
  const off = asideOf(i.values["aside"]);
  const kcal = off && asideNum(off, "kcal");
  const weighs = typed && lineGrams(i.lines[0]!, i.source);
  const own = typeof i.values["label"] === "string" ? i.values["label"] : "";
  return {
    stats,
    lines,
    ...(off && Object.keys(off.per100).length > 0
      ? {
          aside: {
            name: off.name,
            shown:
              kcal === null
                ? ""
                : F.num(Math.round(kcal * (Number(storedServings(i)) || 1)), "kcal"),
          },
        }
      : {}),
    ...(weighs ? { grams: weighs * (Number(storedServings(i)) || 1) } : {}),
    ...(isEaten(i.kind.key) && !i.item && own ? { named: own } : {}),
    ...(isEaten(i.kind.key) && i.item ? { way: i.item.id } : {}),
    foot,
    voce: entry,
    inPlace: !WITH_OWN_FORM.has(i.kind.key) && !isEaten(i.kind.key),
  };
}

export const hasDetails = (d: Details) =>
  d.stats.length + d.lines.length > 0 || d.foot !== "";
