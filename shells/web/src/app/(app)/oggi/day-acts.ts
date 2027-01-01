/**
 * What Oggi writes, one function each, run by whoever holds the database (ADR-0070, W-237): the
 * server's actions (`[[...day]]/actions.ts`: the session, the sealed undo, the page drawn again)
 * and the device's worker (`@lifeos/app/device/acts`, handed over by `device-worker.ts`). The
 * arguments are checked here, once for both: either way they come from outside. Then core's
 * verbs, each scoped by the owner (`ownedBy`). No Next and no `server-only`: a worker packs it.
 *
 * Each write answers its undo, the token of the rows it wrote (Q-544 (a)); «Annulla» itself is
 * its place's own (`revertToken`, the device's `Undos`).
 */
import { F } from "@lifeos/kit";
import type { Db } from "@lifeos/core/db/db";
import type { Owner } from "@lifeos/core/identity/owner";
import { dayMinute, sayDay as saidDay, sayDayVerb, type SaidDay } from "@lifeos/core/day";
import type { Asked as Command } from "@lifeos/core/sync/asked";
import type { Change } from "@lifeos/core/verbs/writer";
import {
  setEntryChoice,
  setEntryNote,
  setEntryNum,
  setEstimateName,
  setEstimateNum,
  setEntryLineQuantity,
  addEntryLine,
  removeEntryLine,
  setEntryServings,
  setEntryStatus,
  setEntryTime,
  setEntryEnd,
  swapPlannedStart,
  trashEntry,
  trashPlanned,
  type Status,
  setEntryLineBrand,
} from "@lifeos/core/entries";
import { logicalDay, type DayClock, type IsoDate } from "@lifeos/core/engines/time";
import { readEntryBand } from "@lifeos/core/day/hours";
import {
  lineOnBrand,
  readFoodChoices,
  readRecipeChoices,
} from "@lifeos/core/food/catalog";
import { onUsualBrand } from "@lifeos/core/food/usual-brand";
import { toLibrary, type Shelved } from "@lifeos/core/food/to-library";
import { lineTotals } from "@lifeos/core/food/totals";
import { entryKindDoubts } from "@lifeos/core/food/typed-doubt";
import { savedDoubt } from "@/features/food/doubt-words";
import { everyWay } from "@lifeos/core/food/ways";
import { putBackAside } from "@lifeos/core/entries/aside";
import {
  isOffered,
  newLineQty,
  weighed,
  type FoodChoice,
} from "@lifeos/core/food/choices";
import {
  itemKey,
  kindKey,
  logEstimate,
  logThing,
  tapDay,
  type LogAsk,
  type LogContext,
  type Logged,
} from "@lifeos/core/things";
import type { Made, Picked, StepsAsk, Tap } from "@/features/add/things-view";
import { readBlocks, setCycleSkip } from "@lifeos/core/plans";
import { saveDock, type Dock } from "@lifeos/core/account/dock";
import { changeGymSet, changeGymSide } from "../palestra/set-acts";
import { setSource } from "@lifeos/core/food/set-source";
import { SOURCES } from "@lifeos/core/food/source";
import { REPEAT_ACTS } from "./repeat-acts";
import { setWay } from "./way-acts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES: readonly Status[] = ["planned", "done", "skipped"];

/** A write saved: its «Annulla» token (null: it wrote nothing). */
export type Saved = {
  undo: string | null;
  /** What the toast adds: numbers typed that cannot be (FD-08). */
  doubt?: string;
};

/** Where an act runs: the database, whose rows, when, and how its undo is kept. */
export type Place = {
  db: Db;
  owner: Owner;
  now: Date;
  /** The owner's day clock, read only by the acts that need it. */
  clock: () => Promise<DayClock>;
  /** Runs a write; its answer, and the token of the rows it wrote (null: none), after `before`'s:
   * what commands whose answer was lost had written. */
  keep: <T>(
    write: () => Promise<T>,
    before?: (value: T) => Change[],
  ) => Promise<{ value: T; undo: string | null }>;
  /** Told when a write landed. */
  landed: () => void;
};

/** A write with its undo; null when it answered `failed` (`undefined`, `null`, `false`). */
async function saved<T>(
  at: Place,
  write: () => Promise<T>,
  failed: (value: T) => boolean = (v) => v === undefined || v === null || v === false,
): Promise<(Saved & { value: T }) | null> {
  const r = await at.keep(write);
  if (failed(r.value)) return null;
  at.landed();
  return r;
}

/** Planned ↔ done or skipped: the status it had (`was`), and its undo; null if not saved. */
export async function changeStatus(
  at: Place,
  id: string,
  status: Status,
): Promise<{ was: Status; undo: string | null } | null> {
  if (!UUID.test(id) || !STATUSES.includes(status)) return null;
  const clock = await at.clock();
  // «Ora della spunta»: a planned instant entry of today ticked done takes now.
  const r = await saved(at, () =>
    setEntryStatus(at.db, at.owner, id, status, {
      at: at.now,
      today: logicalDay(at.now, clock),
    }),
  );
  return r && r.value ? { was: r.value, undo: r.undo } : null;
}

/**
 * «tieni le 20:00» after «Fatto» (proposal §23 Q2): the entry goes back to its planned time,
 * still done; called again it takes the tick's time again. Answers the time it now has
 * («20:00»), null when there was nothing to swap.
 */
export async function swapTime(
  at: Place,
  id: string,
): Promise<{ at: string; undo: string | null } | null> {
  if (!UUID.test(id)) return null;
  const clock = await at.clock();
  const r = await saved(at, () => swapPlannedStart(at.db, at.owner, id));
  if (!r?.value) return null;
  const d = new Date(r.value);
  return { at: F.time(dayMinute(d, logicalDay(d, clock), clock) % 1440), undo: r.undo };
}

/** The day's −/+ on a meal or intake: its undo, null if not saved. */
export async function setServings(
  at: Place,
  id: string,
  servings: string,
): Promise<Saved | null> {
  if (!UUID.test(id) || typeof servings !== "string") return null;
  return saved(
    at,
    () => setEntryServings(at.db, at.owner, id, servings),
    (v) => v === undefined,
  );
}

/**
 * One ingredient's amount typed on the timeline (his §261): the quantity of one line of this entry
 * only (FD-93, ADR-0007). Answers its undo, null if not saved.
 */
export async function setLineQuantity(
  at: Place,
  id: string,
  lineId: string,
  quantity: number,
): Promise<Saved | null> {
  if (!UUID.test(id) || !UUID.test(lineId) || typeof quantity !== "number") return null;
  return saved(
    at,
    () => setEntryLineQuantity(at.db, at.owner, id, lineId, quantity),
    (v) => v === undefined,
  );
}

/**
 * A food added to an entry on the timeline (his §261, as in the Library): its values of today as the
 * line's snapshot (ADR-0007), at his «Di solito» unless said (`newLineQty`, MOD-51, PAT-107; W-153
 * (1): the 10 Dec fix reached the Library's meals, not this one). Answers its undo, null if not
 * saved.
 */
export async function addLine(
  at: Place,
  id: string,
  key: string,
  typed?: number,
  /** The line's id, made by the screen: asked again, it is stored once (ADR-0070). */
  line?: string,
): Promise<Saved | null> {
  if (!UUID.test(id) || typeof key !== "string") return null;
  if (line !== undefined && !UUID.test(line)) return null;
  if (typed !== undefined && !(typed > 0)) return null;
  const clock = await at.clock();
  const today = logicalDay(at.now, clock);
  const choices = await readFoodChoices(at.db, at.owner, today);
  const c = choices.find((x) => x.key === key && isOffered(x));
  if (!c) return null;
  const quantity = typed ?? newLineQty(choices, key);
  // a new line starts on the brand · confezione he uses most (Q-302 (a))
  const [made] = await onUsualBrand(
    at.db,
    at.owner,
    today,
    [
      {
        itemId: c.foodId,
        productId: c.productId,
        name: c.name,
        quantity: String(quantity),
        unit: c.unit,
        per100: weighed(c),
      },
    ],
    choices,
  );
  return saved(at, () => addEntryLine(at.db, at.owner, id, made!, line));
}

/** A line taken out of an entry on the timeline (his §261): its undo, null if not saved. */
export async function removeLine(
  at: Place,
  id: string,
  lineId: string,
): Promise<Saved | null> {
  if (!UUID.test(id) || !UUID.test(lineId)) return null;
  return saved(at, () => removeEntryLine(at.db, at.owner, id, lineId));
}

/**
 * A line of an entry on another brand and pack of its food (Q-238 (a); his W-50 «modificare le
 * marche e le confezioni… per i cibi inseriti nella timeline»): `key` the food or «cibo:marca»,
 * `format` its pack or none. Only this entry changes; its values and price are the new brand's
 * today (ADR-0007, FD-82). Answers its undo; null if not.
 */
export async function setLineBrand(
  at: Place,
  id: string,
  lineId: string,
  key: string,
  format: string | null,
  /** Its preps (Q-332 (a)): the values as eaten after them; null keeps them as weighed. */
  preps: readonly string[] | null = null,
): Promise<Saved | null> {
  const ids = key.split(":");
  if (
    !UUID.test(id) ||
    !UUID.test(lineId) ||
    ids.length > 2 ||
    !ids.every((x) => UUID.test(x)) ||
    (format !== null && !UUID.test(format)) ||
    (preps !== null &&
      (!Array.isArray(preps) ||
        preps.length > 4 ||
        !preps.every((k) => typeof k === "string" && /^[A-Za-z]{1,20}$/.test(k))))
  )
    return null;
  const clock = await at.clock();
  const to = await lineOnBrand(
    at.db,
    at.owner,
    logicalDay(at.now, clock),
    key,
    format,
    preps,
  );
  if (!to) return null;
  return saved(at, () => setEntryLineBrand(at.db, at.owner, id, lineId, to));
}

/**
 * An entry's time changed on the timeline (his §241 (j)): its wall-clock minute (0…1439) on its own
 * day, or none. Answers its undo; null if not saved.
 */
export async function setTime(
  at: Place,
  id: string,
  minute: number | null,
): Promise<Saved | null> {
  if (!UUID.test(id)) return null;
  const clock = await at.clock();
  return saved(
    at,
    () => setEntryTime(at.db, at.owner, id, minute, clock, at.now),
    (v) => v === undefined,
  );
}

/**
 * His hours for an entry's time, read when its clock opens (Q-493 C3, W-133): how often he did that
 * thing at each hour (`readVoceBand`); never with the page (the reads ceiling).
 */
export async function entryBand(
  at: Place,
  id: string,
  which: "time" | "start" | "end",
): Promise<number[] | null> {
  if (!UUID.test(id)) return null;
  const clock = await at.clock();
  const today = logicalDay(at.now, clock);
  return readEntryBand(at.db, at.owner, id, which, clock, today);
}

/**
 * One end of an entry's span typed on its open box (a sleep's bed or wake, Q-387 (a)): its wall
 * minute, placed against the other end. Answers its undo; null if not saved.
 */
export async function setEnd(
  at: Place,
  id: string,
  end: "start" | "end",
  minute: number,
): Promise<Saved | null> {
  if (!UUID.test(id) || (end !== "start" && end !== "end")) return null;
  const clock = await at.clock();
  return saved(
    at,
    () => setEntryEnd(at.db, at.owner, id, end, minute, clock),
    (v) => v === undefined,
  );
}

/** «Elimina»: an entry to the trash with its children: its undo, null if there was none. */
export async function removeEntry(at: Place, id: string): Promise<Saved | null> {
  if (!UUID.test(id)) return null;
  return saved(at, () => trashEntry(at.db, at.owner, id));
}

/** Each ricetta's kcal, for the chips of a dish it is offered to; one with none has no number. */
async function waysKcal(at: Place): Promise<Map<string, string>> {
  const today = logicalDay(at.now, await at.clock());
  const choices = await readFoodChoices(at.db, at.owner, today);
  const by = new Map(choices.map((c) => [c.key, c]));
  const recipes = everyWay(await readRecipeChoices(at.db, at.owner, today, choices));
  return new Map(
    recipes.flatMap((r) => {
      const lines = r.parts.flatMap((p) => {
        const c = p.mealEstimate ?? by.get(p.key);
        return c ? [{ quantity: p.quantity, values: weighed(c) }] : [];
      });
      const kcal = r.estimate ? r.estimate["kcal"] : lineTotals(lines)["kcal"];
      return kcal === undefined
        ? []
        : [[r.recipeId, F.num(Math.round(Number(kcal)), "kcal")] as const];
    }),
  );
}

export type ShelfAnswer = Shelved & Saved & { kcal?: Record<string, string> };

/**
 * «Nell'Elenco» on a food voce (W-56, Q-263 (a)): what the verb did or why not, and its undo;
 * a new saved meal's id made here, the command's (ADR-0070). `way`: with a kept meal's name, one
 * more ricetta of it, once offered and said yes.
 */
export async function saveToLibrary(
  at: Place,
  id: string,
  way?: boolean,
): Promise<ShelfAnswer | null> {
  if (!UUID.test(id)) return null;
  const made = crypto.randomUUID();
  const r = await saved(
    at,
    () => toLibrary(at.db, at.owner, id, made, way === true ? "way" : "auto"),
    () => false,
  );
  if (!r) return null;
  const offered = !r.value.ok && r.value.offer;
  return {
    ...r.value,
    undo: r.undo,
    ...(offered ? { kcal: Object.fromEntries(await waysKcal(at)) } : {}),
  };
}

/** «Togli i previsti (n)»: the day's planned rows to the trash; which went, and the undo. */
export async function removePlanned(
  at: Place,
  ids: string[],
): Promise<{ gone: string[]; undo: string | null }> {
  if (!Array.isArray(ids) || ids.length > 200 || !ids.every((i) => UUID.test(i)))
    return { gone: [], undo: null };
  const r = await saved(at, () => trashPlanned(at.db, at.owner, ids));
  return r ? { gone: r.value, undo: r.undo } : { gone: [], undo: null };
}

/**
 * A day's whole food said (BD-46, ACT-44, ACT-50): «whole», all of it is logged; a range; null, the
 * day opened again. Never a day to come. Answers its undo; null if not saved. `by`: the screen's id
 * for it, so one asked again after a lost answer is stored once (ADR-0070).
 */
export async function sayDay(
  at: Place,
  day: string,
  said: SaidDay,
  by?: Command,
): Promise<Saved | null> {
  const p = sayDayVerb.input.safeParse({ day, said, asked: by });
  if (!p.success || day > logicalDay(at.now, await at.clock())) return null;
  const { undo } = await at.keep(
    () => saidDay(at.db, at.owner, p.data),
    (before) => before,
  );
  at.landed();
  return { undo };
}

/**
 * When one logs. The dock's quick taps (water, «al volo», steps) are for today and days gone: a
 * day to come is null; the add's pick (`toCome`) takes it too, its entry saved planned by the
 * verb (Q-438 (a), Q-440 (a), MOD-15).
 */
async function loggingDay(at: Place, day: string, toCome = false) {
  const clock = await at.clock();
  const today = logicalDay(at.now, clock);
  return day > today && !toCome ? null : { clock, now: at.now, today };
}

/**
 * «+250 ml», «+500 ml» (kinds.md: water is quick): a water entry, now today, else the day only.
 * Answers its id and the toast's «Annulla» token (his 15 Nov: no «Ancora +500?»); null when none.
 */
export async function addWater(
  at: Place,
  day: string,
  ml: 250 | 500,
  tap?: Tap,
): Promise<Made | null> {
  if (!ISO.test(day) || (ml !== 250 && ml !== 500)) return null;
  return logHere(at, { key: kindKey("water"), day, minute: null, amount: ml }, tap);
}

/** A drink's ml changed from the water's box (MOD-11; his 15 Nov «modificare le quantità»). */
export async function setDrinkMl(
  at: Place,
  id: string,
  ml: number,
): Promise<number | null | undefined> {
  if (!UUID.test(id)) return undefined;
  const was = await setEntryNum(at.db, at.owner, id, "ml", ml);
  if (was !== undefined) at.landed();
  return was;
}

/**
 * One number of an entry changed on its tile in the day (his §311: «every tile that shows a stored
 * value is edited where it is»; PAT-13): the registry says whether the field is a number of its
 * type and within its bounds. Answers its undo, null if not saved.
 */
export async function saveEntryNum(
  at: Place,
  id: string,
  field: string,
  value: number | null,
): Promise<Saved | null> {
  if (
    !UUID.test(id) ||
    typeof field !== "string" ||
    !(value === null || typeof value === "number")
  )
    return null;
  // an estimate's label number (`stima:kcal`) is its one line's (FD-92, Q-277 (a)); null takes a
  // number away — not an estimate's
  if (field.startsWith("stima:")) {
    if (value === null) return null;
    const r = await saved(
      at,
      () => setEstimateNum(at.db, at.owner, id, field.slice(6), value),
      (v) => v === undefined,
    );
    // its first number has no «Annulla» here, as before the door (Q-387 (a))
    return (
      r && {
        undo: r.value === null ? null : r.undo,
        ...savedDoubt(await entryKindDoubts(at.db, at.owner, id, field.slice(6))),
      }
    );
  }
  return saved(
    at,
    () => setEntryNum(at.db, at.owner, id, field, value, undefined, at.now),
    (v) => v === undefined,
  );
}

/**
 * An entry's note typed in its band (PAT-13; Q-387 (a): the old page's doors move into the box);
 * "" takes it away. Answers its undo, null if not saved.
 */
export async function saveEntryNote(
  at: Place,
  id: string,
  note: string,
): Promise<Saved | null> {
  if (!UUID.test(id) || typeof note !== "string") return null;
  return saved(
    at,
    () => setEntryNote(at.db, at.owner, id, note, at.now),
    (v) => v === undefined,
  );
}

const SOURCE_OF = "stima:source:";

/**
 * A yes/no or a choice of an entry changed on its tile (Q-51 (a); Q-386 (a): the old page's doors
 * move into the box): the registry says the field is of that type and the value one of its own;
 * null takes it away. Answers its undo, null if not saved.
 */
export async function saveEntryChoice(
  at: Place,
  id: string,
  field: string,
  value: string | boolean | null,
): Promise<Saved | null> {
  if (
    !UUID.test(id) ||
    typeof field !== "string" ||
    !(value === null || typeof value === "string" || typeof value === "boolean")
  )
    return null;
  // a stima's name (`stima:name`) is its one line's and the voce's (W-56)
  if (field === "stima:name")
    return typeof value !== "string"
      ? null
      : saved(
          at,
          () => setEstimateName(at.db, at.owner, id, value),
          (v) => v === undefined,
        );
  // where one of its numbers comes from (`stima:source:kcal`, MOD-12)
  if (field.startsWith(SOURCE_OF)) {
    const to = SOURCES.find((s) => s === value);
    return !to
      ? null
      : saved(
          at,
          () =>
            setSource(at.db, at.owner, "entry", id, field.slice(SOURCE_OF.length), to),
          (v) => !v,
        );
  }
  // the numbers a food took the place of, back as a line (W-56)
  if (field === "stima:back")
    return saved(
      at,
      () => putBackAside(at.db, at.owner, id),
      (v) => v === undefined,
    );
  return saved(
    at,
    () => setEntryChoice(at.db, at.owner, id, field, value, at.now),
    (v) => v === undefined,
  );
}

/**
 * «Al volo» (FOOD-44, ADR-0060): one tap logs an «assunzione» at its dose, now,
 * as one line with today's catalog values (the snapshot, ADR-0007). Answers the
 * new entry's id and its «Annulla» token; null when nothing was logged.
 */
export async function logIntake(
  at: Place,
  day: string,
  foodId: string,
  tap?: Tap,
): Promise<Made | null> {
  if (!ISO.test(day) || !UUID.test(foodId)) return null;
  return logHere(at, { key: itemKey(foodId), day, minute: null }, tap, (c) =>
    c.some((x) => x.key === foodId && x.intake),
  );
}

type Asked = Pick<LogAsk, "day" | "minute" | "drawnToday">;

/** What came with an add (it comes from outside: each checked): for the ask, and for its context. */
const tapped = (tap: Tap | undefined) => ({
  ask: tap?.drawnToday === true ? { drawnToday: true } : {},
  ctx: typeof tap?.id === "string" && UUID.test(tap.id) ? { id: tap.id } : {},
});

/** What the one verb wrote, as the screen takes it: its id, undo and count, or why not. */
async function made(
  at: Place,
  ask: Asked,
  today: IsoDate,
  log: () => Promise<Logged>,
): Promise<Picked & { count?: number }> {
  const { value: r, undo } = await at.keep(log);
  if (!r.ok) return { refused: r.refused };
  at.landed();
  const day = tapDay(ask, today);
  return {
    id: r.id,
    undo,
    ...(day === ask.day ? {} : { day }),
    ...(r.count === undefined ? {} : { count: r.count }),
  };
}

/**
 * One thing logged by the one verb (`core/things` `logThing`, PAT-60, Q-264 (a)): its id and
 * «Annulla» token, null when refused. `only`: a check on his foods before it writes.
 */
async function logHere(
  at: Place,
  ask: LogAsk,
  tap?: Tap,
  only?: (choices: readonly FoodChoice[]) => boolean,
): Promise<(Made & { count?: number }) | null> {
  const r = await logged(at, ask, tap, only);
  return "id" in r ? r : null;
}

async function logged(
  at: Place,
  thing: LogAsk,
  tap?: Tap,
  only?: (choices: readonly FoodChoice[]) => boolean,
  toCome = false,
): Promise<Picked & { count?: number }> {
  const t = tapped(tap);
  const ask = { ...thing, ...t.ask };
  const day = await loggingDay(at, ask.day, toCome);
  if (!day) return { refused: "future" };
  const { db, owner } = at;
  const item = ask.key.startsWith("item:");
  const choices = item ? await readFoodChoices(db, owner, day.today) : [];
  if (only && !only(choices)) return { refused: "unknown" };
  const recipes = item ? await readRecipeChoices(db, owner, day.today, choices) : [];
  const ctx: LogContext = { ...day, choices, recipes, ...t.ctx };
  return made(at, ask, day.today, () => logThing(db, owner, ask, ctx));
}

const THING = /^(item:[0-9a-f-]{36}|kind:[a-z_]{1,40})$/i;

/**
 * A pick in the add (PAT-109, PAT-60; Q-265 (a)): the thing logged by the one verb at the spot's
 * minute (none: now), its id and «Annulla» token, or why not — the add then opens its form. `block`: a
 * planned row's ring (PL-40, W-42) — the blocco of that kind, its defaults over his last values (a
 * measure's are never taken: it is asked, W-283).
 */
export async function logPick(
  at: Place,
  key: string,
  day: string,
  minute: number | null,
  block?: string,
  tap?: Tap,
): Promise<Picked> {
  if (typeof key !== "string" || !THING.test(key) || !ISO.test(day))
    return { refused: "unknown" };
  if (block !== undefined && !UUID.test(block)) return { refused: "unknown" };
  // the day's minute: past 24:00 for the night (`dayMinute`)
  if (minute !== null && !(Number.isInteger(minute) && minute >= 0 && minute < 2880))
    return { refused: "invalid" };
  // the add, not the dock: on a day to come the pick is saved planned (Q-438 (a))
  const given = block === undefined ? {} : await blockGiven(at, block, key);
  if (!given) return { refused: "unknown" };
  const ring = block !== undefined;
  return logged(at, { key, day, minute, given, ring }, tap, undefined, true);
}

/** A blocco's defaults as values, when it is of the kind picked; null when not his or not that. */
async function blockGiven(
  at: Place,
  id: string,
  key: string,
): Promise<Record<string, string> | null> {
  const b = (await readBlocks(at.db, at.owner)).find((x) => x.id === id);
  if (!b?.kind || kindKey(b.kind) !== key) return null;
  return Object.fromEntries(
    Object.entries(b.defaults).flatMap(([k, v]) =>
      typeof v === "string" || typeof v === "number" ? [[k, String(v)]] : [],
    ),
  );
}

/**
 * «+» in the add with a name typed (Q-277 (a), FD-92): a meal «stima» of that name at the
 * spot's minute, its id for its box to open and its «Annulla» token.
 */
export async function makeEstimate(
  at: Place,
  name: string,
  day: string,
  minute: number | null,
  tap?: Tap,
): Promise<Picked> {
  if (typeof name !== "string" || !ISO.test(day)) return { refused: "unknown" };
  if (minute !== null && !(Number.isInteger(minute) && minute >= 0 && minute < 2880))
    return { refused: "invalid" };
  const when = await loggingDay(at, day, true);
  if (!when) return { refused: "future" };
  const t = tapped(tap);
  const ask = { name, day, minute, ...t.ask };
  return made(at, ask, when.today, () =>
    logEstimate(at.db, at.owner, ask, { ...when, choices: [], ...t.ctx }),
  );
}

/** The dock he edits (PAT-99): his pins of «Al volo», in his order; what was kept comes back. */
export async function saveDockPins(at: Place, dock: Dock): Promise<Dock> {
  const kept = await saveDock(at.db, at.owner, dock);
  at.landed();
  return kept;
}

/**
 * The day's steps from the dock (ACT-19, BD-40; his 29 Nov: «modificabile per intero, ma anche
 * con incrementi»): `count` is the count as it is now, typed whole, or his step over the count
 * shown (over the one stored, when another screen added to it since). Today it is the reading of this minute, never a sum of taps: the day reads its
 * last. On a day gone there is no minute: it is the day's closing count. Answers the reading's
 * id and its undo (a new reading taken away, or the one replaced put back), and the
 * count now; null when refused.
 */
export async function logSteps(
  at: Place,
  day: string,
  count: StepsAsk,
  tap?: Tap,
): Promise<{ id: string; undo: string | null; count: number } | null> {
  const whole = typeof count === "number";
  const numbers = whole ? [count] : [count?.by, count?.shown];
  if (!ISO.test(day) || !numbers.every((n) => Number.isInteger(n))) return null;
  // the one verb (`core/things`, PAT-60): the reading of this minute, or the day's closing one
  const r = await logHere(
    at,
    {
      key: kindKey("steps"),
      day,
      minute: null,
      ...(whole ? { amount: count } : { more: { by: count.by, shown: count.shown } }),
    },
    tap,
  );
  // no count: tried again, and stored the first time
  const stands = r?.count ?? (whole ? count : count.shown + count.by);
  return r && { id: r.id, undo: r.undo, count: stands };
}

/** Today's «Salta» (PL-43): one ciclo's step skipped this day only, or back. */
export async function skipStep(
  at: Place,
  day: string,
  cycleId: string,
  skipped: boolean,
): Promise<void> {
  if (!ISO.test(day) || !UUID.test(cycleId) || typeof skipped !== "boolean") return;
  await setCycleSkip(at.db, at.owner, day, cycleId, skipped);
  at.landed();
}

/** Every act by its name: what a device's worker may be asked (`app/device/acts.ts`). */
export const DAY_ACTS = {
  changeStatus,
  swapTime,
  setServings,
  setLineQuantity,
  addLine,
  removeLine,
  setLineBrand,
  setWay,
  setTime,
  entryBand,
  setEnd,
  removeEntry,
  saveToLibrary,
  removePlanned,
  sayDay,
  addWater,
  setDrinkMl,
  saveEntryNum,
  saveEntryNote,
  saveEntryChoice,
  logIntake,
  logPick,
  makeEstimate,
  saveDockPins,
  logSteps,
  skipStep,
  // a finished session's set, on its cube (W-129 (23), ACT-13, TR-13)
  changeGymSet,
  changeGymSide,
  // «Ripeti» on an entry (PL-44)
  ...REPEAT_ACTS,
};
