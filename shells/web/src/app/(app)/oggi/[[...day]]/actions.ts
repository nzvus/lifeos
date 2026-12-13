"use server";
/**
 * Today's row actions (V-01): tick a planned entry done, skip it, remove it
 * to the trash, and their Undo. Each is a public endpoint: the session's
 * owner, the arguments checked, then core's repository (ownedBy). They
 * answer what Undo needs: the status it had, or whether it happened.
 */
import { revalidatePath } from "next/cache";
import { F } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { dayMinute, setClosure, type Closure } from "@lifeos/core/day";
import {
  restoreEntry,
  setEntryChoice,
  setEntryNote,
  setEntryNum,
  setEstimateNum,
  setEntryLineQuantity,
  addEntryLine,
  removeEntryLine,
  type CheckedLine,
  setEntryServings,
  setEntryStatus,
  setEntryTime,
  setEntryEnd,
  swapPlannedStart,
  trashEntry,
  trashPlanned,
  type Status,
  setEntryLineBrand,
  type LineBrand,
} from "@lifeos/core/entries";
import { logicalDay } from "@lifeos/core/engines/time";
import { readEntryBand } from "@lifeos/core/day/hours";
import { recomputeWeekTargets } from "@lifeos/core/energy";
import {
  lineOnBrand,
  readFoodChoices,
  readRecipeChoices,
} from "@lifeos/core/food/catalog";
import { onUsualBrand } from "@lifeos/core/food/usual-brand";
import { newLineQty, weighed, type FoodChoice } from "@lifeos/core/food/choices";
import {
  itemKey,
  kindKey,
  logEstimate,
  logThing,
  type LogAsk,
  type Logged,
} from "@lifeos/core/things";
import type { Picked } from "@/features/add/things-view";
import { readBlocks } from "@lifeos/core/plans";
import { saveDock, type Dock } from "@lifeos/core/account/dock";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES: readonly Status[] = ["planned", "done", "skipped"];

export async function changeStatus(id: string, status: Status): Promise<Status | null> {
  if (!UUID.test(id) || !STATUSES.includes(status)) return null;
  const { clock } = await ownerClock();
  const at = new Date();
  // «Ora della spunta»: a planned instant entry of today ticked done takes now.
  const before = await setEntryStatus(await getDb(), await requireOwner(), id, status, {
    at,
    today: logicalDay(at, clock),
  });
  revalidatePath("/", "layout");
  return before;
}

/**
 * «tieni le 20:00» after «Fatto» (proposal §23 Q2): the entry goes back to its planned time,
 * still done; called again it takes the tick's time again. Answers the time it now has
 * («20:00»), null when there was nothing to swap.
 */
export async function swapTime(id: string): Promise<string | null> {
  if (!UUID.test(id)) return null;
  const { clock } = await ownerClock();
  const at = await swapPlannedStart(await getDb(), await requireOwner(), id);
  if (at === null) return null;
  revalidatePath("/", "layout");
  const d = new Date(at);
  return F.time(dayMinute(d, logicalDay(d, clock), clock) % 1440);
}

/** The day's −/+ on a meal or intake: answers the servings it had ("1" for none), null if not saved. */
export async function setServings(id: string, servings: string): Promise<string | null> {
  if (!UUID.test(id) || typeof servings !== "string") return null;
  const before = await setEntryServings(
    await getDb(),
    await requireOwner(),
    id,
    servings,
  );
  if (before === undefined) return null;
  revalidatePath("/", "layout");
  return before ?? "1";
}

/**
 * One ingredient's amount typed on the timeline (his §261): the quantity of one line of this entry
 * only (FD-93, ADR-0007). Answers the quantity it had for «Annulla», null if not saved.
 */
export async function setLineQuantity(
  id: string,
  lineId: string,
  quantity: number,
): Promise<number | null> {
  if (!UUID.test(id) || !UUID.test(lineId) || typeof quantity !== "number") return null;
  const was = await setEntryLineQuantity(
    await getDb(),
    await requireOwner(),
    id,
    lineId,
    quantity,
  );
  if (was === undefined) return null;
  revalidatePath("/", "layout");
  return Number(was);
}

/**
 * A food added to an entry on the timeline (his §261, as in the Library): its values of today as the
 * line's snapshot (ADR-0007), at his «Di solito» unless said (`newLineQty`, MOD-51, PAT-107; W-153
 * (1): the 10 Dec fix reached the Library's meals, not this one). Answers the new line's id, null if
 * not saved.
 */
export async function addLine(
  id: string,
  key: string,
  typed?: number,
): Promise<string | null> {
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
  const made = await addEntryLine(db, owner, id, line!);
  if (!made) return null;
  revalidatePath("/", "layout");
  return made;
}

/** A line taken out of an entry on the timeline (his §261): answers it as it was, for «Annulla». */
export async function removeLine(
  id: string,
  lineId: string,
): Promise<CheckedLine | null> {
  if (!UUID.test(id) || !UUID.test(lineId)) return null;
  const gone = await removeEntryLine(await getDb(), await requireOwner(), id, lineId);
  if (!gone) return null;
  revalidatePath("/", "layout");
  return gone;
}

const NUM = /^-?\d{1,7}(\.\d{1,6})?$/;
/** A line sent back for «Annulla»: what every kind of it shares, checked field by field. */
const lineOk = (l: {
  productId: string | null;
  name: string;
  unit: string;
  per100: Record<string, string>;
}) =>
  l !== null &&
  typeof l === "object" &&
  (l.productId === null || UUID.test(l.productId)) &&
  typeof l.name === "string" &&
  l.name.length <= 200 &&
  typeof l.unit === "string" &&
  l.unit.length <= 12 &&
  typeof l.per100 === "object" &&
  l.per100 !== null &&
  Object.entries(l.per100).every(
    ([k, v]) => /^[A-Za-z0-9_]{1,40}$/.test(k) && NUM.test(v),
  );
/**
 * A line of an entry on another brand and pack of its food (Q-238 (a); his W-50 «modificare le
 * marche e le confezioni… per i cibi inseriti nella timeline»): `key` the food or «cibo:marca»,
 * `format` its pack or none. Only this entry changes; its values and price are the new brand's
 * today (ADR-0007, FD-82). Answers the line as it was, for «Annulla» (`putLineBrand`); null if not.
 */
export async function setLineBrand(
  id: string,
  lineId: string,
  key: string,
  format: string | null,
  /** Its preps (Q-332 (a)): the values as eaten after them; null keeps them as weighed. */
  preps: readonly string[] | null = null,
): Promise<LineBrand | null> {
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
  const was = await setEntryLineBrand(db, owner, id, lineId, to);
  if (!was) return null;
  revalidatePath("/", "layout");
  return was;
}

/** «Annulla» of a brand changed: the line as it was, checked field by field before it goes back. */
export async function putLineBrand(
  id: string,
  lineId: string,
  l: LineBrand,
): Promise<boolean> {
  const ok =
    UUID.test(id) &&
    UUID.test(lineId) &&
    lineOk(l) &&
    UUID.test(l.itemId) &&
    (l.formatId === null || UUID.test(l.formatId));
  if (!ok) return false;
  const back = await setEntryLineBrand(
    await getDb(),
    await requireOwner(),
    id,
    lineId,
    l,
  );
  if (back) revalidatePath("/", "layout");
  return !!back;
}

/** «Annulla» of a removed line: the line it answered, checked field by field before it goes back. */
export async function restoreLine(id: string, l: CheckedLine): Promise<boolean> {
  const ok =
    UUID.test(id) &&
    lineOk(l) &&
    (l.itemId === null || UUID.test(l.itemId)) &&
    (l.formatId === undefined || l.formatId === null || UUID.test(l.formatId)) &&
    NUM.test(l.quantity);
  if (!ok) return false;
  const made = await addEntryLine(await getDb(), await requireOwner(), id, l);
  if (made) revalidatePath("/", "layout");
  return !!made;
}

/**
 * An entry's time changed on the timeline (his §241 (j)): its wall-clock minute (0…1439) on its own
 * day, or none. Answers the minute it had (null: none) for «Annulla»; undefined if not saved.
 */
export async function setTime(
  id: string,
  minute: number | null,
): Promise<number | null | undefined> {
  if (!UUID.test(id)) return undefined;
  const { clock } = await ownerClock();
  const was = await setEntryTime(await getDb(), await requireOwner(), id, minute, clock);
  if (was !== undefined) revalidatePath("/", "layout");
  return was;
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
 * minute, placed against the other end. Answers the minute it had for «Annulla»; undefined if
 * not saved.
 */
export async function setEnd(
  id: string,
  end: "start" | "end",
  minute: number,
): Promise<number | undefined> {
  if (!UUID.test(id) || (end !== "start" && end !== "end")) return undefined;
  const { clock } = await ownerClock();
  const was = await setEntryEnd(
    await getDb(),
    await requireOwner(),
    id,
    end,
    minute,
    clock,
  );
  if (was !== undefined) revalidatePath("/", "layout");
  return was;
}

export async function removeEntry(id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const done = await trashEntry(await getDb(), await requireOwner(), id);
  revalidatePath("/", "layout");
  return done;
}

export async function bringBack(id: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const done = await restoreEntry(await getDb(), await requireOwner(), id);
  revalidatePath("/", "layout");
  return done;
}

/** «Togli i previsti (n)»: the day's planned rows to the trash; answers which went, for Undo. */
export async function removePlanned(ids: string[]): Promise<string[]> {
  if (!Array.isArray(ids) || ids.length > 200 || !ids.every((i) => UUID.test(i)))
    return [];
  const gone = await trashPlanned(await getDb(), await requireOwner(), ids);
  revalidatePath("/", "layout");
  return gone;
}

/** Undo of «Togli i previsti»: each one back. */
export async function bringBackAll(ids: string[]): Promise<boolean> {
  if (!Array.isArray(ids) || ids.length > 200 || !ids.every((i) => UUID.test(i)))
    return false;
  const db = await getDb();
  const owner = await requireOwner();
  for (const id of ids) await restoreEntry(db, owner, id);
  revalidatePath("/", "layout");
  return true;
}

/** «Chiudi la giornata» (S-T28): complete, partial, or reopened (null); never a day still to come. */
export async function closeDay(day: string, state: Closure | null): Promise<boolean> {
  if (!ISO.test(day) || ![null, "complete", "partial"].includes(state)) return false;
  const { clock } = await ownerClock();
  if (day > logicalDay(new Date(), clock)) return false;
  await setClosure(await getDb(), await requireOwner(), day, state);
  revalidatePath("/", "layout");
  return true;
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
 * Answers its id, for the toast's «Annulla» (his 15 Nov: no «Ancora +500?»); null when none.
 */
export async function addWater(day: string, ml: 250 | 500): Promise<string | null> {
  if (!ISO.test(day) || (ml !== 250 && ml !== 500)) return null;
  return logHere({ key: kindKey("water"), day, minute: null, amount: ml });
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
 * type and within its bounds. Answers the value it had for «Annulla», undefined if not saved.
 */
export async function saveEntryNum(
  id: string,
  field: string,
  value: number | null,
): Promise<number | null | undefined> {
  if (
    !UUID.test(id) ||
    typeof field !== "string" ||
    !(value === null || typeof value === "number")
  )
    return undefined;
  // an estimate's label number (`stima:kcal`) is its one line's (FD-92, Q-277 (a)); null takes a
  // number away, the «Annulla» of its first save (Q-387 (a)) — not an estimate's
  const was = field.startsWith("stima:")
    ? value === null
      ? undefined
      : await setEstimateNum(
          await getDb(),
          await requireOwner(),
          id,
          field.slice(6),
          value,
        )
    : await setEntryNum(await getDb(), await requireOwner(), id, field, value);
  if (was !== undefined) revalidatePath("/", "layout");
  return was;
}

/**
 * An entry's note typed in its band (PAT-13; Q-387 (a): the old page's doors move into the box);
 * "" takes it away. Answers the note it had ("" none), undefined if not saved.
 */
export async function saveEntryNote(
  id: string,
  note: string,
): Promise<string | undefined> {
  if (!UUID.test(id) || typeof note !== "string") return undefined;
  const was = await setEntryNote(await getDb(), await requireOwner(), id, note);
  if (was !== undefined) revalidatePath("/", "layout");
  return was;
}

/**
 * A yes/no or a choice of an entry changed on its tile (Q-51 (a); Q-386 (a): the old page's doors
 * move into the box): the registry says the field is of that type and the value one of its own;
 * null takes it away («Annulla» of one that was not there). Answers the value it had.
 */
export async function saveEntryChoice(
  id: string,
  field: string,
  value: string | boolean | null,
): Promise<string | boolean | null | undefined> {
  if (
    !UUID.test(id) ||
    typeof field !== "string" ||
    !(value === null || typeof value === "string" || typeof value === "boolean")
  )
    return undefined;
  const was = await setEntryChoice(await getDb(), await requireOwner(), id, field, value);
  if (was !== undefined) revalidatePath("/", "layout");
  return was;
}

/**
 * «Al volo» (FOOD-44, ADR-0060): one tap logs an «assunzione» at its dose, now,
 * as one line with today's catalog values (the snapshot, ADR-0007). Answers the
 * new entry's id, for «Annulla»; null when nothing was logged.
 */
export async function logIntake(day: string, foodId: string): Promise<string | null> {
  if (!ISO.test(day) || !UUID.test(foodId)) return null;
  return logHere({ key: itemKey(foodId), day, minute: null }, (c) =>
    c.some((x) => x.key === foodId && x.intake),
  );
}

/**
 * One thing logged by the one verb (`core/things` `logThing`, PAT-60, Q-264 (a)): its id for
 * «Annulla», null when refused. `only`: a check on his foods before it writes.
 */
async function logHere(
  ask: LogAsk,
  only?: (choices: readonly FoodChoice[]) => boolean,
): Promise<string | null> {
  const r = await logged(ask, only);
  return r.ok ? r.id : null;
}

async function logged(
  ask: LogAsk,
  only?: (choices: readonly FoodChoice[]) => boolean,
  toCome = false,
): Promise<Logged> {
  const at = await loggingDay(ask.day, toCome);
  if (!at) return { ok: false, refused: "future" };
  const { owner, db, clock, now, today } = at;
  const item = ask.key.startsWith("item:");
  const choices = item ? await readFoodChoices(db, owner, today) : [];
  if (only && !only(choices)) return { ok: false, refused: "unknown" };
  const recipes = item ? await readRecipeChoices(db, owner, today, choices) : [];
  const r = await logThing(db, owner, ask, { clock, now, today, choices, recipes });
  if (r.ok) revalidatePath("/", "layout");
  return r;
}

const THING = /^(item:[0-9a-f-]{36}|kind:[a-z_]{1,40})$/i;

/**
 * A pick in the add (PAT-109, PAT-60; Q-265 (a)): the thing logged by the one verb at the spot's
 * minute (none: now), its id for «Annulla», or why not — the add then opens its form. `block`: a
 * planned row's ring (PL-40, W-42) — the blocco of that kind, its defaults over his last values.
 */
export async function logPick(
  key: string,
  day: string,
  minute: number | null,
  block?: string,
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
  const r = await logged({ key, day, minute, given }, undefined, true);
  return r.ok ? { id: r.id } : { refused: r.refused };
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
 * spot's minute, its id for «Annulla» and for its box to open.
 */
export async function makeEstimate(
  name: string,
  day: string,
  minute: number | null,
): Promise<Picked> {
  if (typeof name !== "string" || !ISO.test(day)) return { refused: "unknown" };
  if (minute !== null && !(Number.isInteger(minute) && minute >= 0 && minute < 2880))
    return { refused: "invalid" };
  const at = await loggingDay(day, true);
  if (!at) return { refused: "future" };
  const { owner, db, clock, now, today } = at;
  const r = await logEstimate(
    db,
    owner,
    { name, day, minute },
    { clock, now, today, choices: [] },
  );
  if (r.ok) revalidatePath("/", "layout");
  return r.ok ? { id: r.id } : { refused: r.refused };
}

/**
 * A thing logged now, today, from a page with no day of its own (the Library's «Registra» on a
 * meal saved): the one verb (PAT-60, Q-178 (a)); «Annulla» is `removeEntry`.
 */
export async function logNow(key: string): Promise<Picked> {
  const { clock } = await ownerClock();
  return logPick(key, logicalDay(new Date(), clock), null);
}

/** «Ricalcola»: this week's automatic targets made again (core/energy; a v1 check-in stays). */
export async function recomputeTargets(): Promise<void> {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  await recomputeWeekTargets(db, owner, logicalDay(new Date(), clock), clock);
  revalidatePath("/", "layout");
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
 * con incrementi»): `total` is the count as it is now — typed whole, or the count shown plus
 * his step. Today it is the reading of this minute, never a sum of taps: the day reads its
 * last. On a day gone there is no minute: it is the day's closing count. Answers the reading's
 * id and, when that reading was there already, what it held (for «Annulla»); null when refused.
 */
export async function logSteps(
  day: string,
  total: number,
): Promise<{ id: string; was?: number | null } | null> {
  if (!ISO.test(day) || !Number.isInteger(total)) return null;
  const at = await loggingDay(day);
  if (!at) return null;
  const { owner, db, clock, now, today } = at;
  // the one verb (`core/things`, PAT-60): the reading of this minute, or the day's closing one
  const r = await logThing(
    db,
    owner,
    { key: kindKey("steps"), day, minute: null, amount: total },
    { clock, now, today, choices: [] },
  );
  if (!r.ok) return null;
  revalidatePath("/", "layout");
  return r.undo === null ? { id: r.id, was: r.was } : { id: r.id };
}
