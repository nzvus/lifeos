"use server";
/**
 * Today's row actions (V-01): tick a planned entry done, skip it, remove it
 * to the trash, and their «Annulla». Each is a public endpoint: the session's
 * owner, the arguments checked, then core's repository (ownedBy). Each write
 * answers its undo, the rows it wrote sealed (`_server/undo.ts`; Q-544 (a));
 * «Annulla» sends it back to `revertChange`, one action for every write.
 */
import { revalidatePath } from "next/cache";
import { F } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { revertToken, sealed, withUndo } from "@/app/_server/undo";
import type { Db } from "@lifeos/core/db/db";
import type { Owner } from "@lifeos/core/identity/owner";
import {
  dayMinute,
  readClosure,
  roughInput,
  setClosure,
  setRough,
} from "@lifeos/core/day";
import type { RoughDay } from "@lifeos/core/engines/body";
import {
  setEntryChoice,
  setEntryNote,
  setEntryNum,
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
import { logicalDay } from "@lifeos/core/engines/time";
import { readEntryBand } from "@lifeos/core/day/hours";
import {
  lineOnBrand,
  readFoodChoices,
  readRecipeChoices,
} from "@lifeos/core/food/catalog";
import { onUsualBrand } from "@lifeos/core/food/usual-brand";
import { toLibrary, type Shelved } from "@lifeos/core/food/to-library";
import { newLineQty, weighed, type FoodChoice } from "@lifeos/core/food/choices";
import {
  itemKey,
  kindKey,
  logEstimate,
  logThing,
  tapDay,
  type LogAsk,
  type Logged,
} from "@lifeos/core/things";
import type { Made, Picked, StepsAsk, Tap } from "@/features/add/things-view";
import { readBlocks } from "@lifeos/core/plans";
import { saveDock, type Dock } from "@lifeos/core/account/dock";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES: readonly Status[] = ["planned", "done", "skipped"];

/** A write saved: its «Annulla» token (null: it wrote nothing). */
type Saved = { undo: string | null };

/**
 * A write of the owner's through the door, with its undo; null when it answered `failed`
 * (`undefined`, `null` or `false`: not saved).
 */
async function saved<T>(
  write: (db: Db, owner: Owner) => Promise<T>,
  failed: (value: T) => boolean = (v) => v === undefined || v === null || v === false,
  /** The owner, when the caller has already read the session (outside a render it is read anew). */
  who?: Owner,
): Promise<(Saved & { value: T }) | null> {
  const db = await getDb();
  const owner = who ?? (await requireOwner());
  const r = await withUndo(owner, () => write(db, owner));
  if (failed(r.value)) return null;
  revalidatePath("/", "layout");
  return r;
}

/** «Annulla» of any write here (PAT-21, Q-544 (a)): its rows as they were; false if not. */
export async function revertChange(token: string): Promise<boolean> {
  return revertToken(token);
}

/** Planned ↔ done or skipped: the status it had (`was`), and its undo; null if not saved. */
export async function changeStatus(
  id: string,
  status: Status,
): Promise<{ was: Status; undo: string | null } | null> {
  if (!UUID.test(id) || !STATUSES.includes(status)) return null;
  const { clock } = await ownerClock();
  const at = new Date();
  // «Ora della spunta»: a planned instant entry of today ticked done takes now.
  const r = await saved((db, owner) =>
    setEntryStatus(db, owner, id, status, { at, today: logicalDay(at, clock) }),
  );
  return r && r.value ? { was: r.value, undo: r.undo } : null;
}

/**
 * «tieni le 20:00» after «Fatto» (proposal §23 Q2): the entry goes back to its planned time,
 * still done; called again it takes the tick's time again. Answers the time it now has
 * («20:00»), null when there was nothing to swap.
 */
export async function swapTime(
  id: string,
): Promise<{ at: string; undo: string | null } | null> {
  if (!UUID.test(id)) return null;
  const { clock } = await ownerClock();
  const r = await saved((db, owner) => swapPlannedStart(db, owner, id));
  if (!r?.value) return null;
  const d = new Date(r.value);
  return { at: F.time(dayMinute(d, logicalDay(d, clock), clock) % 1440), undo: r.undo };
}

/** The day's −/+ on a meal or intake: its undo, null if not saved. */
export async function setServings(id: string, servings: string): Promise<Saved | null> {
  if (!UUID.test(id) || typeof servings !== "string") return null;
  return saved(
    (db, owner) => setEntryServings(db, owner, id, servings),
    (v) => v === undefined,
  );
}

/**
 * One ingredient's amount typed on the timeline (his §261): the quantity of one line of this entry
 * only (FD-93, ADR-0007). Answers its undo, null if not saved.
 */
export async function setLineQuantity(
  id: string,
  lineId: string,
  quantity: number,
): Promise<Saved | null> {
  if (!UUID.test(id) || !UUID.test(lineId) || typeof quantity !== "number") return null;
  return saved(
    (db, owner) => setEntryLineQuantity(db, owner, id, lineId, quantity),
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
  id: string,
  key: string,
  typed?: number,
): Promise<Saved | null> {
  if (!UUID.test(id) || typeof key !== "string") return null;
  if (typed !== undefined && !(typed > 0)) return null;
  const { clock } = await ownerClock();
  const db = await getDb();
  const owner = await requireOwner();
  const today = logicalDay(new Date(), clock);
  const choices = await readFoodChoices(db, owner, today);
  const c = choices.find((x) => x.key === key);
  if (!c) return null;
  const quantity = typed ?? newLineQty(choices, key);
  // a new line starts on the brand · confezione he uses most (Q-302 (a))
  const [line] = await onUsualBrand(
    db,
    owner,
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
  return saved((d, o) => addEntryLine(d, o, id, line!));
}

/** A line taken out of an entry on the timeline (his §261): its undo, null if not saved. */
export async function removeLine(id: string, lineId: string): Promise<Saved | null> {
  if (!UUID.test(id) || !UUID.test(lineId)) return null;
  return saved((db, owner) => removeEntryLine(db, owner, id, lineId));
}

/**
 * A line of an entry on another brand and pack of its food (Q-238 (a); his W-50 «modificare le
 * marche e le confezioni… per i cibi inseriti nella timeline»): `key` the food or «cibo:marca»,
 * `format` its pack or none. Only this entry changes; its values and price are the new brand's
 * today (ADR-0007, FD-82). Answers its undo; null if not.
 */
export async function setLineBrand(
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
  const { clock } = await ownerClock();
  const db = await getDb();
  const owner = await requireOwner();
  const to = await lineOnBrand(
    db,
    owner,
    logicalDay(new Date(), clock),
    key,
    format,
    preps,
  );
  if (!to) return null;
  return saved((d, o) => setEntryLineBrand(d, o, id, lineId, to), undefined, owner);
}

/**
 * An entry's time changed on the timeline (his §241 (j)): its wall-clock minute (0…1439) on its own
 * day, or none. Answers its undo; null if not saved.
 */
export async function setTime(id: string, minute: number | null): Promise<Saved | null> {
  if (!UUID.test(id)) return null;
  const { clock } = await ownerClock();
  return saved(
    (db, owner) => setEntryTime(db, owner, id, minute, clock),
    (v) => v === undefined,
  );
}

/**
 * His hours for an entry's time, read when its clock opens (Q-493 C3, W-133): how often he did that
 * thing at each hour (`readVoceBand`); never with the page (the reads ceiling).
 */
export async function entryBand(
  id: string,
  which: "time" | "start" | "end",
): Promise<number[] | null> {
  if (!UUID.test(id)) return null;
  const { clock } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  return readEntryBand(await getDb(), await requireOwner(), id, which, clock, today);
}

/**
 * One end of an entry's span typed on its open box (a sleep's bed or wake, Q-387 (a)): its wall
 * minute, placed against the other end. Answers its undo; null if not saved.
 */
export async function setEnd(
  id: string,
  end: "start" | "end",
  minute: number,
): Promise<Saved | null> {
  if (!UUID.test(id) || (end !== "start" && end !== "end")) return null;
  const { clock } = await ownerClock();
  return saved(
    (db, owner) => setEntryEnd(db, owner, id, end, minute, clock),
    (v) => v === undefined,
  );
}

/** «Elimina»: an entry to the trash with its children: its undo, null if there was none. */
export async function removeEntry(id: string): Promise<Saved | null> {
  if (!UUID.test(id)) return null;
  return saved((db, owner) => trashEntry(db, owner, id));
}

/**
 * «Nell'Elenco» on a food voce (W-56, Q-263 (a)): what the verb did or why not, and its undo;
 * a new saved meal's id made here, the command's (ADR-0070).
 */
export async function saveToLibrary(id: string): Promise<(Shelved & Saved) | null> {
  if (!UUID.test(id)) return null;
  const made = crypto.randomUUID();
  const r = await saved(
    (db, owner) => toLibrary(db, owner, id, made),
    () => false,
  );
  return r && { ...r.value, undo: r.undo };
}

/** «Togli i previsti (n)»: the day's planned rows to the trash; which went, and the undo. */
export async function removePlanned(
  ids: string[],
): Promise<{ gone: string[]; undo: string | null }> {
  if (!Array.isArray(ids) || ids.length > 200 || !ids.every((i) => UUID.test(i)))
    return { gone: [], undo: null };
  const r = await saved((db, owner) => trashPlanned(db, owner, ids));
  return r ? { gone: r.value, undo: r.undo } : { gone: [], undo: null };
}

/**
 * A day's whole food said (BD-46, ACT-44, ACT-50): «whole», all of it is logged; a range; null, the
 * day opened again. Never a day to come. Answers its undo; null if not saved.
 */
export async function sayDay(
  day: string,
  said: "whole" | RoughDay | null,
): Promise<Saved | null> {
  const range = roughInput.nullable().safeParse(said === "whole" ? null : said);
  if (!ISO.test(day) || !range.success) return null;
  const { clock } = await ownerClock();
  if (day > logicalDay(new Date(), clock)) return null;
  return saved(
    async (db, owner) => {
      if (said === "whole") return setClosure(db, owner, day, "complete");
      const whole = (await readClosure(db, owner, day)) === "complete";
      await setRough(db, owner, day, range.data);
      // the last word holds, a day closed whole on another screen too; after the range is in, so a
      // failure between the two loses neither. One closed «in part» by an older version stays
      if (whole) await setClosure(db, owner, day, null);
    },
    () => false,
  );
}

/**
 * Who logs, and when. One tap's start. The dock's quick taps (water, «al volo», steps) are for
 * today and days gone: a day to come is null; the add's pick (`toCome`) takes it too, its entry
 * saved planned by the verb (Q-438 (a), Q-440 (a), MOD-15).
 */
async function loggingDay(day: string, toCome = false) {
  const owner = await requireOwner();
  const { clock } = await ownerClock();
  const now = new Date();
  const today = logicalDay(now, clock);
  if (day > today && !toCome) return null;
  return { owner, db: await getDb(), clock, now, today };
}

/**
 * «+250 ml», «+500 ml» (kinds.md: water is quick): a water entry, now today, else the day only.
 * Answers its id and the toast's «Annulla» token (his 15 Nov: no «Ancora +500?»); null when none.
 */
export async function addWater(
  day: string,
  ml: 250 | 500,
  tap?: Tap,
): Promise<Made | null> {
  if (!ISO.test(day) || (ml !== 250 && ml !== 500)) return null;
  return logHere({ key: kindKey("water"), day, minute: null, amount: ml }, tap);
}

/** A drink's ml changed from the water's box (MOD-11; his 15 Nov «modificare le quantità»). */
export async function setDrinkMl(
  id: string,
  ml: number,
): Promise<number | null | undefined> {
  if (!UUID.test(id)) return undefined;
  const was = await setEntryNum(await getDb(), await requireOwner(), id, "ml", ml);
  if (was !== undefined) revalidatePath("/", "layout");
  return was;
}

/**
 * One number of an entry changed on its tile in the day (his §311: «every tile that shows a stored
 * value is edited where it is»; PAT-13): the registry says whether the field is a number of its
 * type and within its bounds. Answers its undo, null if not saved.
 */
export async function saveEntryNum(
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
      (db, owner) => setEstimateNum(db, owner, id, field.slice(6), value),
      (v) => v === undefined,
    );
    // its first number has no «Annulla» here, as before the door (Q-387 (a))
    return r && { undo: r.value === null ? null : r.undo };
  }
  return saved(
    (db, owner) => setEntryNum(db, owner, id, field, value),
    (v) => v === undefined,
  );
}

/**
 * An entry's note typed in its band (PAT-13; Q-387 (a): the old page's doors move into the box);
 * "" takes it away. Answers its undo, null if not saved.
 */
export async function saveEntryNote(id: string, note: string): Promise<Saved | null> {
  if (!UUID.test(id) || typeof note !== "string") return null;
  return saved(
    (db, owner) => setEntryNote(db, owner, id, note),
    (v) => v === undefined,
  );
}

/**
 * A yes/no or a choice of an entry changed on its tile (Q-51 (a); Q-386 (a): the old page's doors
 * move into the box): the registry says the field is of that type and the value one of its own;
 * null takes it away. Answers its undo, null if not saved.
 */
export async function saveEntryChoice(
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
  return saved(
    (db, owner) => setEntryChoice(db, owner, id, field, value),
    (v) => v === undefined,
  );
}

/**
 * «Al volo» (FOOD-44, ADR-0060): one tap logs an «assunzione» at its dose, now,
 * as one line with today's catalog values (the snapshot, ADR-0007). Answers the
 * new entry's id and its «Annulla» token; null when nothing was logged.
 */
export async function logIntake(
  day: string,
  foodId: string,
  tap?: Tap,
): Promise<Made | null> {
  if (!ISO.test(day) || !UUID.test(foodId)) return null;
  return logHere({ key: itemKey(foodId), day, minute: null }, tap, (c) =>
    c.some((x) => x.key === foodId && x.intake),
  );
}

/** What the one verb answered, as the screen takes it: the rows it wrote sealed, or why not. */
const made = (owner: Owner, r: Logged, ask: Asked, today: string): Picked => {
  if (!r.ok) return { refused: r.refused };
  const day = tapDay(ask, today);
  return {
    id: r.id,
    undo: sealed(owner, r.undo),
    ...(day === ask.day ? {} : { day }),
  };
};
type Asked = Pick<LogAsk, "day" | "minute" | "drawnToday">;

/** What came with an add (a public endpoint: each checked): for the ask, and for its context. */
const tapped = (tap: Tap | undefined) => ({
  ask: tap?.drawnToday === true ? { drawnToday: true } : {},
  ctx: typeof tap?.id === "string" && UUID.test(tap.id) ? { id: tap.id } : {},
});

/**
 * One thing logged by the one verb (`core/things` `logThing`, PAT-60, Q-264 (a)): its id and
 * «Annulla» token, null when refused. `only`: a check on his foods before it writes.
 */
async function logHere(
  ask: LogAsk,
  tap?: Tap,
  only?: (choices: readonly FoodChoice[]) => boolean,
): Promise<Made | null> {
  const r = await logged(ask, tap, only);
  return "id" in r ? r : null;
}

async function logged(
  thing: LogAsk,
  tap?: Tap,
  only?: (choices: readonly FoodChoice[]) => boolean,
  toCome = false,
): Promise<Picked> {
  const t = tapped(tap);
  const ask = { ...thing, ...t.ask };
  const at = await loggingDay(ask.day, toCome);
  if (!at) return { refused: "future" };
  const { owner, db, clock, now, today } = at;
  const item = ask.key.startsWith("item:");
  const choices = item ? await readFoodChoices(db, owner, today) : [];
  if (only && !only(choices)) return { refused: "unknown" };
  const recipes = item ? await readRecipeChoices(db, owner, today, choices) : [];
  const r = await logThing(db, owner, ask, {
    clock,
    now,
    today,
    choices,
    recipes,
    ...t.ctx,
  });
  if (r.ok) revalidatePath("/", "layout");
  return made(owner, r, ask, today);
}

const THING = /^(item:[0-9a-f-]{36}|kind:[a-z_]{1,40})$/i;

/**
 * A pick in the add (PAT-109, PAT-60; Q-265 (a)): the thing logged by the one verb at the spot's
 * minute (none: now), its id and «Annulla» token, or why not — the add then opens its form. `block`: a
 * planned row's ring (PL-40, W-42) — the blocco of that kind, its defaults over his last values.
 */
export async function logPick(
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
  const given = block === undefined ? {} : await blockGiven(block, key);
  if (!given) return { refused: "unknown" };
  return logged({ key, day, minute, given }, tap, undefined, true);
}

/** A blocco's defaults as values, when it is of the kind picked; null when not his or not that. */
async function blockGiven(
  id: string,
  key: string,
): Promise<Record<string, string> | null> {
  const b = (await readBlocks(await getDb(), await requireOwner())).find(
    (x) => x.id === id,
  );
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
  name: string,
  day: string,
  minute: number | null,
  tap?: Tap,
): Promise<Picked> {
  if (typeof name !== "string" || !ISO.test(day)) return { refused: "unknown" };
  if (minute !== null && !(Number.isInteger(minute) && minute >= 0 && minute < 2880))
    return { refused: "invalid" };
  const at = await loggingDay(day, true);
  if (!at) return { refused: "future" };
  const { owner, db, clock, now, today } = at;
  const t = tapped(tap);
  const ask = { name, day, minute, ...t.ask };
  const r = await logEstimate(db, owner, ask, {
    clock,
    now,
    today,
    choices: [],
    ...t.ctx,
  });
  if (r.ok) revalidatePath("/", "layout");
  return made(owner, r, ask, today);
}

/**
 * A thing logged now, today, from a page with no day of its own (the Library's «Registra» on a
 * meal saved): the one verb (PAT-60, Q-178 (a)); «Annulla» is `revertChange` of its token.
 */
export async function logNow(key: string): Promise<Picked> {
  const { clock } = await ownerClock();
  return logPick(key, logicalDay(new Date(), clock), null);
}

/** The dock he edits (PAT-99): his pins of «Al volo», in his order; what was kept comes back. */
export async function saveDockPins(dock: Dock): Promise<Dock> {
  const owner = await requireOwner();
  const kept = await saveDock(await getDb(), owner, dock);
  revalidatePath("/", "layout");
  return kept;
}

/**
 * The day's steps from the dock (ACT-19, BD-40; his 29 Nov: «modificabile per intero, ma anche
 * con incrementi»): `count` is the count as it is now, typed whole, or his step over the count
 * shown (over the one stored, when another screen added to it since). Today it is the reading of this minute, never a sum of taps: the day reads its
 * last. On a day gone there is no minute: it is the day's closing count. Answers the reading's
 * id and its undo (a new reading taken away, or the one replaced put back), and the count now; null when
 * refused.
 */
export async function logSteps(
  day: string,
  count: StepsAsk,
  tap?: Tap,
): Promise<{ id: string; undo: string | null; count: number } | null> {
  const whole = typeof count === "number";
  const numbers = whole ? [count] : [count?.by, count?.shown];
  if (!ISO.test(day) || !numbers.every((n) => Number.isInteger(n))) return null;
  const at = await loggingDay(day);
  if (!at) return null;
  const { owner, db, clock, now, today } = at;
  const t = tapped(tap);
  // the one verb (`core/things`, PAT-60): the reading of this minute, or the day's closing one
  const r = await logThing(
    db,
    owner,
    {
      key: kindKey("steps"),
      day,
      minute: null,
      ...(whole ? { amount: count } : { more: { by: count.by, shown: count.shown } }),
      ...t.ask,
    },
    { clock, now, today, choices: [], ...t.ctx },
  );
  if (!r.ok) return null;
  revalidatePath("/", "layout");
  // no count: tried again, and stored the first time
  const stands = r.count ?? (whole ? count : count.shown + count.by);
  return { id: r.id, undo: sealed(owner, r.undo), count: stands };
}
