/**
 * What the page asks the device's worker, and how the worker answers (DT-60, FD-73, PAT-21;
 * change `2026-12-18-acqua-local`, slice 8, Q-588 (a), proposal «Decided here» 1 and 3): the
 * water box's read, and every write of the water box and of the dock's two glasses — a drink
 * added (+250, +500), its ml, its time, its removal, and «Annulla» of each — run by the same
 * `core` verbs as the server's actions, on the device's database, so each goes to the outbox in
 * its own transaction (`sync/list.ts`) and the device sends it at once (`Device.kick`).
 *
 * Every answer carries the box drawn again (`view`: the device's read of the day's week,
 * `readWaterWeek`, through the server's own `waterView` with the words the page hands over), so
 * a tap is drawn from one answer and the box is the server's to the pixel. The device reads only
 * the types the box draws (`waterTypes`, Q-613 (a)): the same box, fewer rows. A
 * device not loaded yet answers `off`: the page then keeps the server's actions. «Annulla» of a
 * device's write reverts the rows it holds in memory (unsealed, «Decided here» 3), under a
 * token of its own: a worker started again has none, and «Annulla» answers false.
 * Asks run one at a time (the device has one connection; a revert never meets a half-write).
 * Node-free: the worker runs it.
 */
import type { Db } from "@lifeos/core/db/db";
import { readWaterWeek } from "@lifeos/core/day/water-read";
import { foodIds } from "@lifeos/core/day/food-ids";
import { readFoodWater } from "@lifeos/core/food/catalog";
import { readClock, readDaysAnd } from "@lifeos/core/day/read";
import { composeDay } from "@lifeos/core/day/timeline";
import { kindRegistry } from "@lifeos/core/kinds";
import { setEntryNum } from "@lifeos/core/entries/values";
import { setEntryTime } from "@lifeos/core/entries/times";
import { trashEntry } from "@lifeos/core/entries/trash";
import { logicalDay } from "@lifeos/core/engines/time/logical-day";
import type { IsoDate } from "@lifeos/core/engines/time";
import type { Owner } from "@lifeos/core/identity/owner";
import { kindKey } from "@lifeos/core/things/things";
import { logThing } from "@lifeos/core/things/log";
import type { Change } from "@lifeos/core/verbs/writer";
import { dayMinute } from "@lifeos/core/day/timeline";
import { waterTypes, waterView, type WaterSay, type WaterView } from "../day/water";
import { acted, Undos, type ActAsk, type Acted } from "./acts";
import { dayAsked, type DayAnswered, type DayAsk } from "./day";

/** A week of water as `readWaterWeek` reads it, and the clock row it was read by. */
type WaterWeek = Awaited<ReturnType<typeof readWaterWeek>> & {
  known: Awaited<ReturnType<typeof readClock>>;
  /** The water of the foods on its days. */
  foods: Awaited<ReturnType<typeof readFoodWater>>;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * What the page asks; each with the box's day (drawn again with the answer), the page's clock
 * (`now`, an ISO instant) and the box's words (`say`, data from the server's page).
 */
export type Ask = { day: IsoDate; now: string; say: WaterSay } & AskBody;
/** What an ask does: read the box, or one of its writes. */
export type AskBody =
  | { do: "read" }
  /** `id`: its entry's; `drawnToday`: `core/things` `LogAsk`. */
  | { do: "add"; ml: 250 | 500; id?: string; drawnToday?: boolean }
  | { do: "setMl"; id: string; ml: number }
  | { do: "setTime"; id: string; minute: number | null }
  | { do: "remove"; id: string }
  | { do: "revert"; token: string };

/**
 * The worker's answer: the write's value and the box drawn after it; `off` before the first
 * load (the page keeps the server's actions); `failed` when it threw (nothing was written).
 */
export type Answered =
  | { off: true }
  | { failed: true }
  | {
      value: unknown;
      view: WaterView;
      /** Its times in ms, in the worker: the write, the box's read and draw (Q-587 (a)'s line). */
      took: { write: number; draw: number };
    };

/** The device's side of the page's asks, over its database as `owner()` (null: not loaded). */
export class Asks {
  private readonly undos = new Undos();
  /**
   * The week last drawn, kept between asks (Q-598 (a)): a water write changes only its own day,
   * so after one only that day is read again. Dropped by `forget` (rows taken from elsewhere).
   */
  private week: { day: IsoDate; read: WaterWeek } | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly db: Db,
    private readonly owner: () => Owner | null,
    /** After a write: the device sends it (`Device.kick`). */
    private readonly wrote: () => void,
  ) {}

  /** Rows written elsewhere were taken: the kept week is read again at the next ask. */
  forget(): void {
    this.week = null;
  }

  /** Work of the worker's own, in its turn among the asks. */
  alone(run: () => Promise<void>): Promise<void> {
    const next = this.queue.then(run);
    this.queue = next.catch(() => {});
    return next;
  }

  /** When the asks taken so far have all answered (the store then closes, `worker.ts`). */
  settled(): Promise<unknown> {
    return this.queue;
  }

  /** One ask, after the ones before it. */
  answer(ask: Ask): Promise<Answered> {
    const next = this.queue.then(() => this.one(ask));
    this.queue = next.catch(() => {});
    return next;
  }

  /** A whole day (`day.ts`), after the asks before it: never read between a write's rows. */
  answerDay(ask: DayAsk): Promise<DayAnswered> {
    const next = this.queue.then(() => dayAsked(this.db, this.owner(), ask));
    this.queue = next.catch(() => {});
    return next;
  }

  /** One of Oggi's writes (`acts.ts`), after the asks before it; sent at once, as the box's. */
  answerAct(ask: ActAsk): Promise<Acted> {
    const next = this.queue.then(async () => {
      const got = await acted(this.db, this.owner(), this.undos, ask);
      if ("wrote" in got && got.wrote) {
        this.forget();
        this.wrote();
      }
      return got;
    });
    this.queue = next.catch(() => {});
    return next;
  }

  private async one(ask: Ask): Promise<Answered> {
    const owner = this.owner();
    if (!owner || !ISO.test(ask.day)) return { off: true };
    const t0 = performance.now();
    const value = ask.do === "read" ? null : await this.write(owner, ask);
    if (ask.do !== "read") this.wrote();
    const t1 = performance.now();
    const view = await this.view(owner, ask);
    const ms = (a: number, b: number) => Math.round((b - a) * 10) / 10;
    return { value, view, took: { write: ms(t0, t1), draw: ms(t1, performance.now()) } };
  }

  /**
   * The day's box as the server's page draws it: its week read here (after a write, only the
   * asked day again, the rest kept), drawn by `waterView`. A read always reads the whole week.
   */
  private async view(owner: Owner, ask: Ask): Promise<WaterView> {
    const kept = ask.do !== "read" && this.week?.day === ask.day ? this.week.read : null;
    const read: WaterWeek = kept
      ? { ...kept, days: await this.oneDay(owner, kept, ask.day) }
      : await this.wholeWeek(owner, ask.day);
    this.week = { day: ask.day, read };
    const now = new Date(ask.now);
    const today = logicalDay(now, read.clock);
    return waterView(
      read.days,
      {
        date: ask.day,
        clock: read.clock,
        nights: read.nights,
        // as the server's page: a day to come draws no water box
        sex: ask.day <= today ? read.sex : null,
        now: ask.day === today ? dayMinute(now, ask.day, read.clock) : null,
        weights: read.weights,
        foods: read.foods,
      },
      ask.say,
    );
  }

  /** The week read whole, with the clock row it was read by (one day is read by it again). */
  private async wholeWeek(owner: Owner, day: IsoDate): Promise<WaterWeek> {
    const known = await readClock(this.db, owner);
    const week = await readWaterWeek(this.db, owner, day, { known, only: waterTypes });
    const foods = await readFoodWater(this.db, owner, week.days.flatMap(foodIds));
    return { ...week, known, foods };
  }

  /** The kept week with the asked day read again (its box's types only, as the week). */
  private async oneDay(owner: Owner, kept: WaterWeek, day: IsoDate) {
    const [rows] = (
      await readDaysAnd(this.db, owner, day, day, kept.known, undefined, waterTypes)
    ).days;
    const now = rows ? composeDay(rows, kindRegistry(rows.userKinds)) : undefined;
    return kept.days.map((d) => (d.day === day && now ? now : d));
  }

  private async write(owner: Owner, ask: Exclude<Ask, { do: "read" }>) {
    const db = this.db;
    if (ask.do === "revert") return this.undos.back(db, owner, ask.token);
    if (ask.do === "setMl") {
      if (!UUID.test(ask.id)) return undefined;
      // as the server's `setDrinkMl`: no «Annulla» (the stepper is its own way back)
      return setEntryNum(db, owner, ask.id, "ml", ask.ml);
    }
    const into: Change[] = [];
    if (ask.do === "remove") {
      if (!UUID.test(ask.id)) return null;
      return (await trashEntry(db, owner, ask.id, into))
        ? { undo: this.undos.keep(into) }
        : null;
    }
    const now = new Date(ask.now);
    const { clock } = await readClock(db, owner);
    if (ask.do === "setTime") {
      if (!UUID.test(ask.id)) return null;
      const was = await setEntryTime(db, owner, ask.id, ask.minute, clock, now, into);
      return was === undefined ? null : { undo: this.undos.keep(into) };
    }
    // +250, +500 (PAT-99's two glasses; FD-73): the server's `addWater`, now on today, else
    // the day only; never a day to come (`loggingDay`)
    if (ask.ml !== 250 && ask.ml !== 500) return null;
    const today = logicalDay(now, clock);
    if (ask.day > today) return null;
    const r = await logThing(
      db,
      owner,
      {
        key: kindKey("water"),
        day: ask.day,
        minute: null,
        amount: ask.ml,
        drawnToday: ask.drawnToday === true,
      },
      {
        clock,
        now,
        today,
        choices: [],
        ...(ask.id && UUID.test(ask.id) ? { id: ask.id } : {}),
      },
    );
    return r.ok ? { id: r.id, undo: this.undos.keep(r.undo) } : null;
  }
}
