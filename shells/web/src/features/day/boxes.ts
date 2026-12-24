/**
 * features/day/boxes.ts — what one type's box on the day says that no declaration of the registry
 * can (MOD-02, PAT-04's form: one map by type key; the path's step 3). The shared rules — a
 * kind's `head`, its food lines, its parts — are in `present.ts`; here only a type's own words:
 * a meal named by its role, a session's sets, a trip's mode. A type with no entry here is drawn
 * by the shared rules alone.
 */
import { F, type BoxEntry } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import { typedEstimate } from "@lifeos/core/food/meal";
import { lineTotals } from "@lifeos/core/food/totals";
import { ACTIVITY, MEAL_ROLE_WORDS, NAMES } from "./words";
import { MODE_WORDS } from "@/features/movement-words";

type Pills = NonNullable<BoxEntry["pills"]>;

/** One type's own parts of its box; each one missing falls back to the shared rule. */
export type OwnBox = {
  title?: (i: DayItem) => string;
  value?: (i: DayItem) => string;
  meta?: (i: DayItem) => string;
  pills?: (i: DayItem) => Pills;
  href?: (i: DayItem, title: string) => { href: string; hrefLabel: string };
};

export const num = (v: unknown) => (typeof v === "string" && v !== "" ? Number(v) : null);
export const short = (s: string, max = 80) =>
  s.length > max ? s.slice(0, max - 1) + "…" : s;
export const minutesBetween = (a: Date | null, b: Date | null) =>
  a && b ? (b.getTime() - a.getTime()) / 60_000 : null;
const label = (i: DayItem) =>
  typeof i.values["label"] === "string" ? i.values["label"] : "";

/** What a meal is made of, in words: its saved meal's name, its label, else its foods. */
function mealContents(i: DayItem): string {
  return (
    // a stima's own name, typed on the voce, before the saved one it came from (W-56)
    typedEstimate(i.values, i.lines)?.name ||
    i.item?.name ||
    label(i) ||
    i.lines
      .map((l) => l.name)
      .filter(Boolean)
      .join(", ")
  );
}

/** A meal with no energy (one line: a coffee, creatine): a drink or a supplement, named as itself. */
function noEnergy(i: DayItem): boolean {
  if (i.lines.length !== 1) return false;
  const servings = typeof i.values["servings"] === "string" ? i.values["servings"] : null;
  const kcal = lineTotals(i.lines, servings)["kcal"];
  return kcal === undefined || Number(kcal) === 0;
}

/** The role a meal is named by on the day, when it has one and is a meal (not a coffee). */
function roleName(i: DayItem): string | undefined {
  return i.subcategory && !noEnergy(i) ? MEAL_ROLE_WORDS[i.subcategory] : undefined;
}

/** A session's working sets and tonnage (the boards: «30 serie · 6.870 kg»); done sets only. */
function sessionPills(i: DayItem): Pills {
  // «serie» are sets with reps: a timed run or a hold is minutes, said by the value.
  const work = i.children
    .flatMap((c) => c.sets)
    .filter((s) => s.done && !s.warmup && s.reps !== null);
  if (work.length === 0) return [];
  const kg = work.reduce(
    (a, s) => a + (s.reps ?? 0) * (s.loadKg === null ? 0 : Number(s.loadKg)),
    0,
  );
  return [
    { t: F.plural(work.length, "serie", "serie") },
    ...(kg > 0 ? [{ t: F.num(kg, "kg") }] : []),
  ];
}

const CHECKIN_WORDS = [
  ["umore", "mood"],
  ["energia", "energy"],
  ["stress", "stress"],
] as const;

/** Every type with words of its own on its box; the keys are the registry's (a test holds it). */
export const OWN: Readonly<Record<string, OwnBox>> = {
  meal: {
    // The boards name a meal by its role; what it was is the line under it.
    title: (i) => roleName(i) || mealContents(i) || NAMES.meal!,
    meta: (i) =>
      roleName(i)
        ? short([mealContents(i), i.note].filter(Boolean).join(" · "))
        : i.note
          ? short(i.note)
          : "",
  },
  // An «assunzione» is named by what was taken (capture.md §4).
  intake: { title: (i) => label(i) || mealContents(i) || NAMES.intake! },
  batch: { title: (i) => label(i) || i.item?.name || NAMES.batch! },
  session: {
    // A session of one exercise and no name is that exercise («Corsa»), not «Allenamento».
    title: (i) =>
      label(i) ||
      i.item?.name ||
      (i.children.length === 1 ? i.children[0]!.item?.name : undefined) ||
      NAMES.session!,
    // Its timed sets can last longer than the session was open: a 49-minute run logged
    // afterwards in a session of one minute (28 Oct) is 49 minutes, and is priced so.
    value: (i) => {
      const timed =
        i.children
          .flatMap((c) => c.sets)
          .filter((s) => s.done && !s.warmup)
          .reduce((a, s) => a + (s.durationS ?? 0), 0) / 60;
      const open = num(i.values["durationMin"]) ?? minutesBetween(i.start, i.end);
      const min = open === null && timed === 0 ? null : Math.max(open ?? 0, timed);
      return min === null ? "" : F.num(Math.round(min), "min");
    },
    pills: sessionPills,
    // A session's gym mode, for its rail key «Inizia» · «Riprendi» (`entry-acts` `railKey`); no
    // other entry has a page from the day: its box draws no link (PlanBox; his §130, §178; W-122).
    href: (i, title) => ({
      href: "/corpo/sessione/" + i.id,
      hrefLabel: "Apri in palestra " + title,
    }),
  },
  trip: {
    // A trip is named by its route («Casa → palestra»).
    title: (i) => i.item?.name || NAMES.trip!,
    meta: (i) => {
      const mode =
        typeof i.values["mode"] === "string" ? MODE_WORDS[i.values["mode"]] : "";
      const min = minutesBetween(i.start, i.end);
      return [mode, min === null ? "" : F.hm(min), i.note ? short(i.note) : ""]
        .filter(Boolean)
        .join(" · ");
    },
  },
  activity: { title: (i) => ACTIVITY[String(i.values["category"])] ?? NAMES.activity! },
  movement: {
    title: (i) => i.note || i.money?.shop || NAMES.movement!,
    value: (i) => (i.money ? F.signed(i.money.amountCents / 100, "€") : ""),
    meta: () => "",
  },
  chore: { title: (i) => i.note || NAMES.chore!, meta: () => "" },
  checkin: {
    meta: (i) =>
      CHECKIN_WORDS.filter(([, k]) => num(i.values[k]) !== null)
        .map(([w, k]) => w + " " + F.n(num(i.values[k])!, 0) + "/5")
        .join(" · "),
  },
};
