/**
 * The one door to the kit's `PlanBox` (PAT-108, PAT-30, VIS-102; Q-75 (a), his «yc» 28 Nov): a
 * type's box hands everything it draws by slot key, in the shape of a kit piece — doors, misure,
 * instruments, tiles, bands — and `planBox` gives back `PlanBox`'s data props, in the order
 * handed (the screen is the caller's order, unchanged).
 *
 * `HANDS` is the list of what each type's box hands today. A line is **as planned** when its
 * slot is a level-1 row of the type (`boxPlan`, from `orca/attributes.md`) and its shape draws
 * that row's instrument, or when one of the rules of `odd` says so (types-left R1–R7, his «yc»
 * 29 Nov); every other line must be in `box-baseline.json`, which only shrinks
 * (`plan.test.ts`): each waits for a sight he has to see. A key or a shape not in `HANDS` is
 * refused.
 */
import type {
  BoxEntry,
  ChartData,
  Fact,
  NutrientsData,
  PlanBand,
  PlanInstrument,
  PlanMisure,
  PlanSlot,
} from "@lifeos/kit";
import { boxPlan, instrumentOf, VOCE, type Instrument } from "@/core/engines/view";
import { kindRegistry } from "@/core/kinds";
import { common } from "@/i18n/common";

/** A door's data (the kit's `PlanSlot` without its key and label). */
export type SlotData =
  | { word: string }
  | { words: string[] }
  | { trend: ChartData; value: string; caption?: string }
  | { nutrients: NutrientsData; value?: string }
  | { rows: BoxEntry[]; value?: string };
export type Supplied = Partial<Record<string, SlotData>>;

/** The shapes a box can be handed: the five doors, then PAT-108's pieces. */
export type Shape =
  | "word"
  | "words"
  | "trend"
  | "door"
  | "rows"
  | "nutrients"
  | "tile"
  | "panel"
  | "cube"
  | "pick"
  | "kin"
  | "barcode"
  | "steps"
  | "note";

/**
 * The instruments each shape may draw (VIS-102, PAT-108). Members are things (his §361, R4):
 * a row of member tiles — a pick among the uses' cells, the kin, the drinks stepped, the packs,
 * a cube — draws a composition row. A `barcode` draws no attribute: it is an action (`ACTS`).
 */
export const DRAWS: Record<Shape, readonly Instrument[]> = {
  word: ["word"],
  words: ["word", "parts"],
  trend: ["line"],
  // every nutrient behind a door, the limits among them
  door: ["parts", "bar"],
  rows: ["parts"],
  // the misure cells: every nutrient, the limits among them (a meal's ATT-07)
  nutrients: ["parts", "bar"],
  tile: ["word", "parts"],
  panel: ["cells", "line", "fan", "band", "tank"],
  cube: ["parts"],
  kin: ["parts"],
  note: ["word"],
  pick: ["cells"],
  barcode: [],
  steps: ["parts"],
};

/**
 * A band that acts is no attribute (R5): it is its row in `orca/actions.md` — the cibo's
 * barcode logs a marca inside its card (ACT-30).
 */
export const ACTS: Record<string, Record<string, string>> = { food: { code: "ACT-30" } };

/**
 * Slots that are parts of one row (R3, R4): a confezione's size, price and value are one
 * member tile of the marca's «confezioni» (ATT-150).
 */
const UNDER: Record<string, Record<string, string>> = {
  product: { pack: "packs", packprice: "packs", packvalue: "packs" },
  // Palestra (PAT-63): what came before the session, tiles under its cube until its first set
  session: { now: "exercises" },
};

/** A marca's and a cibo's tiles that no row of theirs names (his §217–§221). */
const LABEL_TILES = { sugars: "tile", saturatedFat: "tile", salt: "tile" } as const;

/**
 * What every voce's box hands (OBJ-79): its nota a tile band, stima, origine and contesto
 * tiles.
 */
const EVERY_VOCE: Record<string, Shape> = {
  note: "note",
  estimate: "tile",
  origin: "tile",
  context: "tile",
};
/** What each type's box hands today, by slot key (the voci add their fields: `hands`). */
const HANDS: Record<string, Record<string, Shape>> = {
  food: {
    nutrients: "nutrients",
    usual: "tile",
    nova: "tile",
    price: "tile",
    edible: "tile",
    start: "tile",
    ...LABEL_TILES,
    packs: "tile",
    group: "tile",
    doubts: "note",
    code: "barcode",
  },
  product: {
    nutrients: "nutrients",
    usual: "tile",
    nova: "tile",
    price: "tile",
    edible: "tile",
    start: "tile",
    ...LABEL_TILES,
    pack: "tile",
    packprice: "tile",
    packvalue: "tile",
    group: "tile",
  },
  exercise: {
    facts: "tile",
    usual: "tile",
    e1rm: "tile",
    record: "tile",
    uses: "pick",
    cube: "cube",
  },
  // its sessioni, one picked, drawn as the gym draws it (W-129 (24))
  routine: { exercises: "cube", uses: "pick" },
  // a percorso: its modo and its numbers, each a tile changed where it is (Q-100 (a))
  route: { mode: "tile", distanceKm: "tile", durationMin: "tile", walkingM: "tile" },
  // the day's pasto: its `Nutrients` are `MealBox`'s own misure
  // a pasto is a voce: its nota, stima, origine and contesto as every voce's (ATT-144, rule 07)
  // `label`: a stima's typed numbers, each a tile (FD-92, Q-277 (a))
  meal: { limits: "nutrients", servings: "word", label: "tile", ...EVERY_VOCE },
  // the Elenco's pasto
  recipe: { lines: "nutrients", servings: "word", context: "words", kin: "kin" },
  water: { week: "panel", drinks: "steps" },
  // a reading's step from the one before (ATT-160)
  steps: { step: "tile" },
  intake: { compound: "panel", cost: "tile", servings: "tile" },
  weigh_in: { weightKg: "panel" },
  sleep: { hours: "panel" },
  session: { exercises: "cube", now: "tile" },
  // a cucinato: its righe behind their door, what they cost
  batch: { lines: "rows", cost: "tile" },
  // a type the registry does not hold (his own tracker): each value a tile
  [VOCE]: { field: "tile" },
};
/**
 * The slot a voce's value is under when its tile grows in its box (his §273, §277; Q-33): an
 * assunzione's stores or the day's caffeine, a weigh-in's weight, a night's hours, a
 * sessione's esercizi (its cube).
 */
export const GROWN_SLOT: Record<string, string> = {
  intake: "compound",
  weigh_in: "weightKg",
  sleep: "hours",
  session: "exercises",
};

/**
 * The stored number a type's box grows when it has no builder of its own (types-left §4):
 * its first level-0 row that names a field and asks reach or trend — passi's steps, a come
 * stai's umore. Null when no row does.
 */
export function grownField(
  type: string,
): { key: string; slot: string; question: "reach" | "trend" } | null {
  for (const x of boxPlan(type).head)
    if (x.field && (x.question === "reach" || x.question === "trend"))
      return { key: x.field.split(".")[1]!, slot: x.key, question: x.question };
  return null;
}
/**
 * The same, only for a type with no builder of its own (`GROWN_SLOT`): the one field the day
 * page reads 28 days of.
 */
export const rowGrown = (type: string) => (type in GROWN_SLOT ? null : grownField(type));
/**
 * The head's own number as a tile in the open box (R7; his §311: «every tile that shows a
 * stored value is edited where it is»): shut the head says it, open its tile is where he
 * changes it. Its slot may be a panel's too (a pesata's weight, passi's steps).
 */
export function headTile(type: string): Record<string, Shape> {
  const field = HEADLINE[type] ?? rowGrown(type)?.key;
  return field ? { [slotOfField(type, field)]: "tile" } : {};
}
/** The slot a type's grown value is under: its own (`GROWN_SLOT`), else its row's. */
export const grownSlot = (type: string): string | undefined =>
  GROWN_SLOT[type] ?? grownField(type)?.slot;

/** The plan a voce's box is checked against: its type's, or the bare voce's (his own tracker). */
export const voceType = (type: string | undefined): string =>
  type !== undefined && KINDS.has(type) ? type : VOCE;
/** The exercise's words door, with no values of its own to show as tiles (his §311). */
const DOORS: Record<string, Record<string, Shape>> = {
  exercise: { facts: "words" },
  // a scheda never done: its esercizi by name (ATT-45)
  routine: { exercises: "words" },
};

/** A voce's values the box shows elsewhere (its title or its lines), never again as a tile. */
export const SHOWN_ELSEWHERE = new Set([
  "label",
  "servings",
  "durationMin",
  "role",
  "roleSource",
  "plannedStart",
  "timeMode",
  "estimated",
]);
/** The number the box's title line already shows, per kind. */
export const HEADLINE: Record<string, string> = {
  weigh_in: "weightKg",
  steps: "steps",
  water: "ml",
};

/** The slot a voce's field is drawn under: its row's key when the plan names the field. */
export function slotOfField(type: string, field: string): string {
  const all = Object.values(boxPlan(type)).flat();
  const name = type + "." + field;
  return all.find((x) => (x.fields ?? [x.field]).includes(name))?.key ?? field;
}

const KINDS = new Map(kindRegistry().all.map((k) => [k.key, k]));
/** The voci with a box of their own, not the dose's grammar: the pasto, and water's row. */
const OWN_BOX = new Set(["meal", "water"]);

/**
 * Everything a type's box hands: its list; for a voce on the dose's grammar (PAT-108) also
 * each field it shows as a tile, its grown value's panel and what every voce has (OBJ-79).
 */
export function hands(type: string): Record<string, Shape> {
  const own = HANDS[type] ?? {};
  const k = OWN_BOX.has(type) ? undefined : KINDS.get(type);
  if (!k) return type === VOCE ? { ...EVERY_VOCE, ...own } : own;
  const fields = k.fields.filter(
    (f) =>
      !f.internal &&
      f.type !== "ref" &&
      !SHOWN_ELSEWHERE.has(f.key) &&
      HEADLINE[type] !== f.key,
  );
  const grown = grownSlot(type);
  return {
    ...Object.fromEntries(fields.map((f) => [slotOfField(type, f.key), "tile" as Shape])),
    ...EVERY_VOCE,
    ...(grown ? { [grown]: "panel" as Shape } : {}),
    ...own,
  };
}

/** The types with a box on the door: every list above, and every voce of the registry. */
export const BOX_TYPES = [...new Set([...Object.keys(HANDS), ...KINDS.keys()])];

/**
 * Why a line is not as planned, or null. One rule for every type (types-left §2):
 * - R5: an action's band is checked against `orca/actions.md`, not the attributes;
 * - R2: a value whose tile grows is drawn open by its `Andamento` panel — the same row over
 *   time, at whatever level the row is (his §273);
 * - R1: a voce's stored field with no row (his data never filled it, PRD-02) is a `FactRow`
 *   tile edited in place (PAT-13, `box.ts`); the day it holds data it gets its row;
 * - R7: a level-0 word is edited on its tile in the open box; shut it is its icon (§332);
 * - else its level-1 row's instrument, the row found under the slot or the row it is part of.
 */
export function odd(type: string, slot: string, shape: Shape): string | null {
  if (shape === "barcode") return ACTS[type]?.[slot] ? null : "no action row";
  // his own tracker's values: stored fields the registry does not hold (R1)
  if (type === VOCE && slot === "field" && shape === "tile") return null;
  const plan = boxPlan(type);
  const key = UNDER[type]?.[slot] ?? slot;
  const x = plan.open.find((s) => s.key === key);
  if (x) {
    if (shape === "panel" && grownSlot(type) === slot) return null;
    const want = instrumentOf(x);
    return DRAWS[shape].includes(want) ? null : "its row asks " + want;
  }
  const head = plan.head.find((s) => s.key === key);
  if (head && shape === "panel" && grownSlot(type) === slot) return null;
  if (head && shape === "tile" && instrumentOf(head) === "word") return null;
  const stored = KINDS.get(type)?.fields.some((f) => f.key === slot);
  if (!head && shape === "tile" && stored && !plan.page.some((s) => s.key === key))
    return null;
  return "no level-1 row";
}

/** The lines the plan does not name as drawn, `type.slot:shape`: what the baseline must hold. */
export function unplanned(type: string): string[] {
  return [...Object.entries(hands(type)), ...Object.entries(DOORS[type] ?? {})].flatMap(
    ([slot, shape]) => (odd(type, slot, shape) ? [type + "." + slot + ":" + shape] : []),
  );
}

/** A thing handed under its slot key. */
export type At<T> = T & { slot: string };
/** Tags each item with the slot it is drawn under. */
export const at = <T extends object>(slot: string, items: readonly T[]): At<T>[] =>
  items.map((x) => ({ ...x, slot }));

export type Given = {
  doors?: Supplied;
  misure?:
    | { waiting: true }
    | At<Extract<PlanMisure, { nutrients: unknown }>>
    | { facts: At<Fact>[]; label: string };
  instruments?: At<PlanInstrument>[];
  facts?: At<Fact>[];
  bands?: At<PlanBand>[];
};
export type Planned = {
  slots: PlanSlot[];
  misure?: PlanMisure;
  instruments?: PlanInstrument[];
  facts?: Fact[];
  bands?: PlanBand[];
};

/**
 * A refusal: thrown where a developer or a test sees it; in production it is said in the
 * console and the box is drawn — his data is never hidden by a missing line (PRD-22).
 */
function refuse(message: string): void {
  if (process.env.NODE_ENV === "production") console.error(message);
  else throw new Error(message);
}

const SLOT_SHAPES = ["word", "words", "trend", "nutrients", "rows"] as const;
const doorShape = (d: SlotData): Shape => {
  const k = SLOT_SHAPES.find((s) => s in d) ?? "word";
  return k === "nutrients" ? "door" : k;
};
const instrumentShape = (i: PlanInstrument): Shape =>
  "andamento" in i || "trend" in i
    ? "panel"
    : // an activity's parts: its cube, or the live screen's ground (W-129 (23))
      "cube" in i || "ground" in i
      ? "cube"
      : "pick";
const bandShape = (b: PlanBand): Shape =>
  "kin" in b ? "kin" : "barcode" in b ? "barcode" : "steps" in b ? "steps" : "note";

const bare = <T extends object>({ slot: _slot, ...rest }: At<T>) => rest as unknown as T;

export function planBox(type: string, given: Given): Planned {
  const list = hands(type);
  const doors = DOORS[type] ?? {};
  const admit = (slot: string, shape: Shape, from = list) => {
    if (from[slot] !== shape && list[slot] !== shape)
      refuse(
        `box: ${type} hands «${slot}» as ${shape} — not in its list (features/box/plan.ts)`,
      );
  };
  // the doors in the plan's order, then the ones it does not name, as handed (PAT-30)
  const supplied = given.doors ?? {};
  const open = boxPlan(type).open.map((x) => x.key);
  const keys = [
    ...open.filter((k) => supplied[k]),
    ...Object.keys(supplied).filter((k) => supplied[k] && !open.includes(k)),
  ];
  const slots = keys.map((key) => {
    const d = supplied[key]!;
    admit(key, doorShape(d), doors);
    return { key, label: common.slots[key] ?? key, ...d } as PlanSlot;
  });
  const tiles = (fs: At<Fact>[]) =>
    fs.map((f) => {
      admit(f.slot, "tile", headTile(type));
      return bare(f);
    });
  const m = given.misure;
  let misure: PlanMisure | undefined;
  if (m && "waiting" in m) misure = m;
  else if (m && "facts" in m) misure = { facts: tiles(m.facts), label: m.label };
  else if (m) {
    admit(m.slot, "nutrients");
    misure = bare(m);
  }
  return {
    slots,
    ...(misure ? { misure } : {}),
    ...(given.instruments
      ? {
          instruments: given.instruments.map((i) => {
            admit(i.slot, instrumentShape(i));
            return bare(i);
          }),
        }
      : {}),
    ...(given.facts ? { facts: tiles(given.facts) } : {}),
    ...(given.bands
      ? {
          bands: given.bands.map((b) => {
            admit(b.slot, bandShape(b));
            return bare(b);
          }),
        }
      : {}),
  };
}

/** The slot keys of a type's open level a place has not supplied: what its box still lacks. */
export function missingSlots(type: string, supplied: Supplied): string[] {
  return boxPlan(type)
    .open.filter((x) => x.key !== "score" && !supplied[x.key])
    .map((x) => x.key);
}
