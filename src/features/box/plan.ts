/**
 * The one door to the kit's `PlanBox` (PAT-108, PAT-30, VIS-102; Q-75 (a), his «yc» 28 Nov): a
 * type's box hands everything it draws by slot key, in the shape of a kit piece — doors, misure,
 * instruments, tiles, bands — and `planBox` gives back `PlanBox`'s data props, in the order
 * handed (the screen is the caller's order, unchanged).
 *
 * `HANDS` is the list of what each type's box hands today. A line is **as planned** when its
 * slot is a level-1 row of the type (`boxPlan`, from `orca/attributes.md`) and its shape draws
 * that row's instrument; every other line must be in `box-baseline.json`, which only shrinks
 * (`plan.test.ts`): each is an ORCA row to settle with him, type by type (group 3). A key or
 * a shape not in `HANDS` is refused.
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
import { boxPlan, instrumentOf, type Instrument } from "@/core/engines/view";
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
 * The instruments each shape may draw (VIS-102, PAT-108). `pick`, `barcode` and `steps` draw
 * no attribute's instrument yet: a row of its own he picks from, an action, values stepped —
 * each is a baseline line until its ORCA row says what it is.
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
  tile: ["word"],
  panel: ["cells", "line", "fan", "band", "tank"],
  cube: ["parts"],
  kin: ["parts"],
  note: ["word"],
  pick: [],
  barcode: [],
  steps: [],
};

/** A marca's and a cibo's tiles that no row of theirs names (his §217–§221). */
const LABEL_TILES = { sugars: "tile", saturatedFat: "tile", salt: "tile" } as const;

/** What each type's box hands today, by slot key (the voci add their fields: `hands`). */
const HANDS: Record<string, Record<string, Shape>> = {
  food: {
    nutrients: "nutrients",
    usual: "tile",
    nova: "tile",
    price: "tile",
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
  routine: { exercises: "words" },
  // the day's pasto: its `Nutrients` are `MealBox`'s own misure
  meal: { limits: "nutrients", servings: "word", context: "words" },
  // the Elenco's pasto
  recipe: { lines: "nutrients", servings: "word", context: "words", kin: "kin" },
  water: { week: "panel", drinks: "steps" },
  intake: { compound: "panel", cost: "tile", servings: "tile" },
  weigh_in: { weightKg: "panel" },
  sleep: { hours: "panel" },
  session: { exercises: "cube" },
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
/** The exercise's words door, with no values of its own to show as tiles (his §311). */
const DOORS: Record<string, Record<string, Shape>> = { exercise: { facts: "words" } };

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
  return all.find((x) => x.field === type + "." + field)?.key ?? field;
}

const KINDS = new Map(kindRegistry().all.map((k) => [k.key, k]));

/** Everything a type's box hands: its list, and for a voce each field it shows as a tile. */
export function hands(type: string): Record<string, Shape> {
  const own = HANDS[type];
  if (!own) return {};
  // only the voci whose box is the plan's (the day's third box waits for group 3)
  const k = type in GROWN_SLOT ? KINDS.get(type) : undefined;
  const fields = (k?.fields ?? []).filter(
    (f) =>
      !f.internal &&
      f.type !== "ref" &&
      !SHOWN_ELSEWHERE.has(f.key) &&
      HEADLINE[type] !== f.key,
  );
  return {
    ...Object.fromEntries(fields.map((f) => [slotOfField(type, f.key), "tile" as Shape])),
    ...own,
  };
}

/** The types with a box of their own today. */
export const BOX_TYPES = Object.keys(HANDS);

/** Why a line is not as planned, or null. */
function odd(type: string, slot: string, shape: Shape): string | null {
  const x = boxPlan(type).open.find((s) => s.key === slot);
  if (!x) return "no level-1 row";
  const want = instrumentOf(x);
  return DRAWS[shape].includes(want) ? null : "its row asks " + want;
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
  "andamento" in i ? "panel" : "cube" in i ? "cube" : "pick";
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
      admit(f.slot, "tile");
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
