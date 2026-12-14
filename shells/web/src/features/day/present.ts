/**
 * features/day/present.ts — a composed day item as a kit Box (V-01). The
 * one place that decides, per kind, the title, the value, the meta line and
 * the pills on the day; numbers and times go through `F` (content.md).
 * Pure: tested without a browser.
 */
import { F, type BoxEntry, type GlyphOf } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import { inLibrary } from "@lifeos/core/kinds/catalog";
import { lineTotals } from "@lifeos/core/food/totals";
import { typedEstimate } from "@lifeos/core/food/meal";
import { NAMES, TAGS } from "./words";
import { OWN, minutesBetween, num, short } from "./boxes";

/** Its entries are lines of a catalog (a meal's foods: the registry's `composite.lines`). */
const hasLines = (i: DayItem) => !!i.kind.composite && "lines" in i.kind.composite;
/** Its entries hold parts (a session's exercises: the registry's `composite.children`). */
const hasParts = (i: DayItem) => !!i.kind.composite && "children" in i.kind.composite;
const hasField = (i: DayItem, key: string) => i.kind.fields.some((f) => f.key === key);

/**
 * Where a meal's name goes when its box is open (his §160, §210; W-50 (1)): its meal, or the one
 * food it is, open in the Library by id (`inElenco`: a line keeps the name it was logged with);
 * else the name searched in the meals, as before. On his 30 Nov export: 75 meals are one food
 * with no meal (14 named otherwise than their food), 16 a meal of one line; every item of a
 * kind of food lines is a meal (259 meals, 4 batches).
 */
export function mealHref(i: DayItem): { nameHref?: string } {
  // a kind of food lines (the registry's `composite.lines`, MOD-02): its item is a meal
  if (!hasLines(i)) return {};
  if (i.item) return { nameHref: inLibrary("pasti", i.item.id) };
  const only = i.lines.length === 1 ? i.lines[0]! : null;
  if (only?.itemId) return { nameHref: inLibrary("cibi", only.itemId) };
  return {};
}

function title(i: DayItem): string {
  return (
    OWN[i.kind.key]?.title?.(i) ??
    NAMES[i.kind.key] ??
    i.kind.name ??
    i.item?.name ??
    i.kind.key
  );
}

function value(i: DayItem): string {
  const own = OWN[i.kind.key]?.value;
  if (own) return own(i);
  const v = i.values;
  if (hasLines(i)) {
    const servings = typeof v["servings"] === "string" ? v["servings"] : null;
    const kcal = lineTotals(i.lines, servings)["kcal"];
    // an estimate's amount is a placeholder (100 g of its totals): its kcal or nothing (FD-92)
    if (typedEstimate(v, i.lines)) return kcal === undefined ? "" : F.n(Number(kcal), 0);
    // Something with no energy (coffee, creatine, water) says how much, not "0".
    if ((kcal === undefined || Number(kcal) === 0) && i.lines.length === 1) {
      const l = i.lines[0]!;
      return F.num(Number(l.quantity) * Number(servings ?? "1"), l.unit);
    }
    return kcal === undefined ? "" : F.n(Number(kcal), 0);
  }
  const head = i.kind.head;
  if (head === "span") {
    const min = minutesBetween(i.start, i.end);
    return min === null ? "" : F.hm(min);
  }
  if (head) {
    const x = num(v[head.field]);
    const unit = head.unit ?? i.kind.fields.find((f) => f.key === head.field)?.unit ?? "";
    return x === null ? "" : F.num(x / (head.per ?? 1), unit);
  }
  // A kind of the person's own: its first number, with its unit.
  const f = i.kind.fields.find(
    (x) => ["number", "integer"].includes(x.type) && num(v[x.key]) !== null,
  );
  return f ? F.num(num(v[f.key])!, f.unit ?? "") : "";
}

function meta(i: DayItem): string {
  if (i.kind.name) return userMeta(i);
  const own = OWN[i.kind.key]?.meta;
  if (own) return own(i);
  return i.note ? short(i.note) : "";
}

/**
 * A kind of the person's own (it has their name): each field with their word,
 * «Intensità 3/5 · Farmaco ibuprofene»; the first number is the box's value.
 */
function userMeta(i: DayItem): string {
  const v = i.values;
  const head = i.kind.fields.find(
    (x) => ["number", "integer"].includes(x.type) && num(v[x.key]) !== null,
  );
  const parts = i.kind.fields.flatMap((f) => {
    const x = v[f.key];
    if (f === head || x === undefined || x === null || x === "") return [];
    const shown =
      typeof x === "boolean" || x === "true" || x === "false"
        ? x === true || x === "true"
          ? "sì"
          : "no"
        : f.type === "scale"
          ? F.n(Number(x), 0) + "/" + f.scale
          : f.type === "duration" || f.type === "number" || f.type === "integer"
            ? F.num(Number(x), f.unit ?? "")
            : String(x);
    return [(f.label ?? f.key) + " " + shown];
  });
  return short([...parts, i.note].filter(Boolean).join(" · "));
}

/** A session begun and not finished (session.md §6 «On Oggi»): «in corso · Riprendi», not «Fatto». */
export function isRunning(i: DayItem): boolean {
  return (
    hasParts(i) && i.status === "planned" && i.children.some((c) => c.sets.length > 0)
  );
}

/**
 * The servings of something whose lines it multiplies (a meal, an intake):
 * "1" when none is stored; null for any other kind.
 */
export function servingsOf(i: DayItem): string | null {
  if (!hasField(i, "servings")) return null;
  const v = i.values["servings"];
  return typeof v === "string" ? String(Number(v)) : "1";
}

export function present(i: DayItem): BoxEntry {
  const pills: NonNullable<BoxEntry["pills"]> = [];
  for (const t of i.tags) pills.push({ t: TAGS[t] ?? t, of: { fam: "train" } });
  if (i.status === "skipped") pills.push({ t: "saltato", state: "muted" });
  if (hasField(i, "fasted") && i.values["fasted"] !== undefined)
    pills.push(
      i.values["fasted"] === true
        ? { t: "a digiuno", state: "good" }
        : { t: "non a digiuno", state: "warn" },
    );
  if (Number(i.confidence) < 1) pills.push({ t: "stimato", state: "warn" });
  const served = servingsOf(i);
  // The multiplier shows on the row when it is not 1 (FOOD-38, FOOD-47).
  if (served !== null && Number(served) !== 1)
    pills.push({ t: "×" + "\u00a0" + F.input(Number(served), 2) });
  if (isRunning(i)) pills.push({ t: "in corso", state: "good" });
  const own = OWN[i.kind.key];
  if (own?.pills) pills.push(...own.pills(i));
  const of: GlyphOf = { kind: i.kind.key, ...i.item?.drawing };
  // A session's exercises: only those with sets, never the strip of every planned one.
  const members = i.children
    .filter((c) => c.item && (!hasParts(i) || c.sets.length > 0))
    .map((c) => ({ fam: "train", ...c.item!.drawing, title: c.item!.name }));
  return {
    fam: i.family,
    ...(i.subcategory ? { sub: i.subcategory } : {}),
    of,
    title: title(i),
    value: value(i),
    meta: meta(i),
    ...(i.minute !== null ? { time: F.time(i.minute) } : {}),
    planned: i.status === "planned",
    faded: i.status === "skipped",
    pills,
    members,
    ...mealHref(i),
    ...own?.href?.(i, title(i)),
  };
}
