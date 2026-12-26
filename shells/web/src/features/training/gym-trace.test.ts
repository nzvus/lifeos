// The queue of sets under anything (ADR-0070, TR-07, TR-13): two tabs of one phone, then any run of
// taps, changes, «Cambia», «Togli», «Annulla», reloads, a second tab and a second device, on a
// server that answers late, loses requests and loses answers.
import { describe, expect, it, vi } from "vitest";
import fs from "node:fs";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-tabs")).fake.react,
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("./pausa-push", () => ({ usePausaPush: () => {} }));

import type { SetInput } from "@lifeos/core/training/set-input";
import { training } from "@/i18n/training";
import { make } from "./test-tabs";
import { done, exercise, online, open, phone, T0, wait } from "./test-gym";
import type { Sent } from "./gym-sent";
import type { DoneSet, GymExercise } from "./gym-types";
import { useSent } from "./use-sent";

const GONE = training.gym.gone;
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const record = () =>
  JSON.parse(phone.get("lifeos:gym:s") ?? "{}") as {
    sent?: Sent[];
    gone?: string[];
    from?: number;
  };
const waiting = () => record().sent ?? [];

describe.skip("two tabs, one phone, one server", () => {
  const set = {
    id: "id1",
    entryId: "e",
    exerciseId: "x",
    input: {
      reps: "8",
      loadKg: "40",
      rir: "3",
      durationS: "",
      warmup: false,
      perDumbbell: false,
    },
    startedAt: T0,
    endedAt: T0 + 9,
    sides: null,
  };
  function two() {
    const rows = new Map<string, { position: number; reps: string }>();
    // every id it ever stored, as the server's list of changes knows them (`wasStored`)
    const known = new Set<string>();
    const mode = { now: "refuse" as "refuse" | "lose" | "ok" | "land" };
    const actions = {
      tick: async (_e: string, position: number, i: SetInput, t: { id: string }) => {
        if (mode.now === "refuse") return { refused: "No." };
        if (mode.now === "lose") return lost();
        const own = rows.get(t.id);
        if (own) return { position: own.position };
        if (known.has(t.id)) return { refused: GONE, off: true };
        rows.set(t.id, { position, reps: i.reps });
        known.add(t.id);
        return mode.now === "land" ? lost() : { position };
      },
      change: async (_e: string, _p: number, c: Partial<SetInput>, id: string) => {
        const r = rows.get(id);
        if (r && c.reps) r.reps = c.reps;
        return r ? null : GONE;
      },
      untick: async (_e: string, _p: number, id: string) => {
        const there = rows.delete(id);
        return mode.now === "land" ? lost() : there && { undo: null };
      },
      side: async () => true,
    };
    const tab = () => {
      const { draw } = make();
      const read: GymExercise[] = [exercise({ done: [] })];
      return () =>
        draw(() =>
          useSent({
            sessionId: "s",
            read,
            actions: actions as never,
            saved: () => {},
            failed: () => {},
          }),
        );
    };
    return { rows, mode, a: tab(), b: tab() };
  }
  const both = async (mode: "refuse" | "lose" | "land") => {
    const t = two();
    t.mode.now = mode;
    t.a().add(set);
    await wait(0);
    t.b().open();
    await wait(0);
    return t;
  };
  const back = async (t: ReturnType<typeof two>) => {
    t.mode.now = "ok";
    online();
    await wait(1);
  };
  it("both send the same one: stored once", async () => {
    const t = await both("lose");
    await back(t);
    expect([t.rows.size, waiting().length]).toEqual([1, 0]);
  });
  it("taken off in one: the other does not store it", async () => {
    const t = await both("refuse");
    t.b().takeOff({ id: "id1" });
    await wait(0);
    await back(t);
    expect(t.rows.size).toBe(0);
  });
  it("put right in one after a refusal: the other does not store the old numbers", async () => {
    const t = await both("refuse");
    t.b().change({ id: "id1" }, { input: { reps: "9" } });
    await wait(0);
    await back(t);
    expect(t.rows.get("id1")?.reps).toBe("9");
  });
  it("stored by the other, then changed here: the change is sent, not lost", async () => {
    const t = await both("refuse");
    t.mode.now = "ok";
    t.b().add({ ...set, id: "id2", endedAt: T0 + 20 });
    await wait(1);
    expect(waiting()).toEqual([]);
    t.a().change({ id: "id1" }, { input: { reps: "9" } });
    await wait(1);
    expect(t.rows.get("id1")?.reps).toBe("9");
  });
  it("landed with its answer lost, taken off elsewhere: not stored again, nor waited for", async () => {
    const t = await both("land");
    t.rows.clear();
    await back(t);
    expect([t.rows.size, waiting().length, t.a().exercises[0]!.done.length]).toEqual([
      0, 0, 0,
    ]);
  });
  it("taken off, its «Togli» landed and the answer lost, then «Annulla»: stored again, once", async () => {
    const t = await both("land");
    const undo = t.a().takeOff({ id: "id1" })!;
    await wait(0);
    expect(t.rows.size).toBe(0);
    undo();
    await wait(0);
    await back(t);
    expect([...t.rows.values()].map((r) => r.reps)).toEqual(["8"]);
    expect(t.rows.has("id1")).toBe(false);
  });
});

const out: string[] = [];
const tr = (...a: unknown[]) =>
  void out.push(Date.now() - T0 + " " + a.map((v) => (typeof v === "string" ? v : JSON.stringify(v))).join(" "));
describe("any run of taps, saves and reloads", () => {
  type Row = {
    id: string;
    startedAt: number;
    endedAt: number;
    exerciseId: string;
    position: number;
    sides: { leftEnd: number; rightStart: number } | null;
    /** What was reached: its reps, or each side's; its RIR; its load. */
    n: Record<string, string>;
  };
  /** A set as the person left it: each number's last value, and the ones a save that failed may
   * have left; whether it is taken off (`maybe`: a «Togli» or its «Annulla» with no answer). */
  type Truth = {
    entry: string;
    exerciseId: string;
    row: Partial<Row>;
    n: Record<string, string[]>;
    off: "no" | "yes" | "maybe";
    /** Taken off once: put back, it goes after the ones there. */
    moved?: boolean;
    theirs?: boolean;
    /** Its exercise was taken out: a change said refused since is not stored. */
    loose?: boolean;
  };
  const seen = {
    done: 0,
    waited: 0,
    twice: 0,
    off: 0,
    changed: 0,
    rir: 0,
    swapped: 0,
    dropped: 0,
    device: 0,
    tab: 0,
    astray: 0,
    finished: 0,
  };

  /** The server's part, as core's verbs do it. */
  const server = (truth: Truth[]) => {
    const kept = ["e", "f", "g"].map((entryId, i) => ({
      entryId,
      exerciseId: "x" + i,
      unilateral: i === 1,
      gone: false,
      sets: [] as Row[],
    }));
    const of = (id: unknown) => kept.find((e) => e.entryId === id)!;
    const known = new Set<string>();
    const size = (s: Pick<Row, "sides">) => (s.sides ? 2 : 1);
    const end = (e: (typeof kept)[number]) =>
      Math.max(0, ...e.sets.map((s) => s.position + size(s)));
    const add = (e: (typeof kept)[number], row: Row) => {
      e.sets.push(row);
      known.add(row.id);
    };
    const row = (entry: unknown, position: unknown, id: unknown) =>
      of(entry).sets.find((s) => s.id === id && s.position === position);
    const tokens = new Map<string, { entry: unknown; row: Row }>();
    return {
      kept,
      of,
      end,
      add,
      tick: (entry: unknown, asked: unknown, input: unknown, t: unknown) => {
        const e = of(entry);
        const s = t as Row & { sides: { left?: number } | null };
        if (e.gone) return { refused: "No." };
        const own = e.sets.find((o) => o.id === s.id);
        if (own) {
          seen.twice++;
          return { position: own.position };
        }
        if (known.has(s.id)) return { refused: "No.", off: true };
        if (s.exerciseId !== e.exerciseId) return { refused: "No." };
        const { reps, rir, loadKg } = input as SetInput;
        const position = Math.max(Number(asked), end(e));
        const right = String((s.sides as { right?: number } | null)?.right ?? reps);
        const n = s.sides
          ? { reps: String(s.sides.left ?? reps), repsDx: right, rir, kg: loadKg }
          : { reps, rir, kg: loadKg };
        add(e, { ...s, position, n });
        return { position };
      },
      change: (entry: unknown, p: unknown, input: unknown, id: unknown) => {
        const r = row(entry, p, id);
        if (!r || of(entry).gone) return GONE;
        const { reps, rir, loadKg } = input as Partial<SetInput>;
        if (reps !== undefined) r.n["reps"] = reps;
        if (rir !== undefined) r.n["rir"] = rir;
        if (loadKg !== undefined) r.n["kg"] = loadKg;
        return null;
      },
      side: (entry: unknown, p: unknown, side: unknown, n: unknown, id: unknown) => {
        const r = row(entry, p, id);
        if (!r || of(entry).gone) return false;
        r.n[side === "left" ? "reps" : "repsDx"] = String(n);
        return true;
      },
      untick: (entry: unknown, p: unknown, id: unknown) => {
        const r = row(entry, p, id);
        if (!r) return false;
        of(entry).sets = of(entry).sets.filter((s) => s !== r);
        tokens.set("t" + tokens.size, { entry, row: r });
        return { undo: "t" + (tokens.size - 1) };
      },
      revert: (token: unknown) => {
        const { entry, row: r } = tokens.get(token as string)!;
        const e = of(entry);
        if (e.sets.some((s) => s.id === r.id || s.position === r.position)) return false;
        e.sets.push(r);
        return true;
      },
      swap: (entry: unknown, exerciseId: unknown) => {
        const e = of(entry);
        if (e.sets.length > 0 || e.gone) return null;
        const was = e.exerciseId;
        e.exerciseId = exerciseId as string;
        seen.swapped++;
        return was;
      },
      drop: (entry: unknown, gone: unknown) => {
        for (const t of truth) if (t.entry === entry) t.loose = true;
        if (of(entry).gone === gone) return false;
        of(entry).gone = gone as boolean;
        seen.dropped++;
        return true;
      },
      page: () =>
        kept
          .filter((e) => !e.gone)
          .map((e) =>
            exercise({
              entryId: e.entryId,
              exerciseId: e.exerciseId,
              unilateral: e.unilateral,
              betweenS: 10,
              done: [...e.sets]
                .sort((a, b) => a.position - b.position)
                .map((s): DoneSet => ({
                  ...done(s.position),
                  id: s.id,
                  reps: Math.min(Number(s.n["reps"]), Number(s.n["repsDx"] ?? 99)),
                  rir: s.n["rir"] ? Number(s.n["rir"]) : null,
                  loadKg: s.n["kg"]!,
                  startedAt: s.startedAt,
                  endedAt: s.endedAt,
                  sides: s.sides && {
                    ...s.sides,
                    left: Number(s.n["reps"]),
                    right: Number(s.n["repsDx"]),
                  },
                })),
            }),
          ),
    };
  };

  /** One run by its seed: what went wrong, or null. */
  async function run(seed: number, ended: { shut?: () => Promise<void> }) {
    let n = seed * 7919 + 1;
    const chance = () => (n = (n * 48271) % 2147483647) / 2147483647;
    const pick = (k: number) => Math.floor(chance() * k);
    phone.clear();
    out.length = 0;
    const put0 = phone.set.bind(phone);
    phone.set = (k, v) => {
      const p = JSON.parse(v) as { sent?: Sent[]; gone?: string[] };
      tr("REC", p.sent?.map((w) => [w.id.slice(0, 8), (w.startedAt ?? 0) - T0, w.entryId, w.asked && "asked", w.off && "off", w.back && "back", w.place, w.later]) ?? [], "gone", p.gone?.map((g) => g.slice(0, 8)) ?? []);
      return put0(k, v);
    };
    const truth: Truth[] = [];
    const s = server(truth);
    const own = (at: number | null | undefined) =>
      truth.find((t) => t.row.startedAt === at);
    let calm = false;
    let over = false;
    let fault: string | null = null;
    let undoing = false;
    /** What a tab has on its way: one at a time, as Next sends them. */
    const tabs = [0, 1].map(() => ({
      react: make(),
      page: 0,
      line: Promise.resolve() as Promise<unknown>,
      see: null as ReturnType<typeof open> | null,
      /** The last set done on this page. */
      just: null as number | null,
      /** The request on its way: a page that goes leaves it landed, or never sent. */
      flight: null as (() => unknown) | null,
    }));
    let tab = tabs[0]!;
    ended.shut = async () => {
      for (const t of tabs) await shut(t);
    };
    /** An action of this page: it lands, fails, or lands with its answer lost, after a while. */
    const send = (of: typeof tab, act: (...a: unknown[]) => unknown, name = "finish") => {
      const mine = of.page;
      return (...a: unknown[]) => {
        const sent = of.line.then(
          () =>
            new Promise((yes, no) => {
              // the page it waits on is gone: never sent
              if (mine !== of.page) return no(new TypeError());
              const how = calm ? 0 : pick(3);
              const land = () => {
                const res = how === 1 ? null : act(...a);
                tr("land", tabs.indexOf(of), name, ["ok", "LOST", "NOANSWER"][how], a, res);
                return res;
              };
              of.flight = () => (land(), no(new TypeError()));
              setTimeout(
                () => {
                  if (mine !== of.page) return;
                  of.flight = null;
                  const r = land();
                  if (how > 0) return no(new TypeError("Failed to fetch"));
                  yes(r);
                  of.see!.read(s.page());
                },
                calm ? 0 : pick(4) * 2000,
              );
            }),
        );
        of.line = sent.catch(() => {});
        return sent;
      };
    };
    /** The page of a tab goes: what it had on its way landed or not, the rest is never sent. */
    const shut = async (of: typeof tab) => {
      of.page++;
      of.just = null;
      of.flight?.();
      of.flight = null;
      of.react.leave();
      await wait(0);
    };
    const load = async () => {
      const of = tab;
      await shut(of);
      of.line = Promise.resolve();
      const acts = Object.fromEntries(
        (["tick", "change", "side", "untick", "revert", "swap", "drop"] as const).map(
          (k) => [k, send(of, s[k] as (...a: unknown[]) => unknown, k)],
        ),
      );
      const { untick } = acts;
      acts["untick"] = (e, p, id) => {
        const t = own(s.of(e).sets.find((r) => r.id === id)?.startedAt);
        // the «Annulla» of a set just stored: which one, only its own «Togli» says
        if (undoing && t?.off === "no") [t.off, t.moved] = ["maybe", true];
        undoing = false;
        return untick!(e, p, id);
      };
      const finish = send(of, () => {
        over = true;
        // one the server has only waits to be told so: its answer was lost
        const there = (id: string) => s.kept.some((e) => e.sets.some((r) => r.id === id));
        if (waiting().some((w) => !w.off && !there(w.id)))
          fault = "finished with a set that waits";
      });
      of.see = open(s.page(), { ...acts, finish }, {}, of.react);
    };
    await load();
    /** The set the control is on, when it is a done one. */
    const lit = () => {
      const { x, lit } = tab.see!.card();
      const d = x?.done[lit];
      return d && { d, t: own(d.startedAt) };
    };
    const inQueue = (d: DoneSet) =>
      waiting().some((w) => w.id === d.id) || !!record().gone?.includes(d.id!);
    /** A number stepped on a done set: queued, it is the last word; else its save may fail. */
    const step = async (k: string, up: boolean, on: DoneSet | undefined) => {
      const t = own(on?.startedAt);
      if (!t || !on || !tab.see!.has(k)) return;
      const flown = !!on.flown;
      const was = tab.see!.shown(k);
      try {
        tab.see![up ? "more" : "less"](k);
      } catch {
        return; // no «−» at its least
      }
      let v = tab.see!.shown(k).replace(",", ".").replace("—", "");
      // a set another tab did may be the last now, its RIR the one asked: a tap's own is by its rule
      if (k === "rir")
        v = up ? String(was === "—" ? 0 : +was + 1) : +was ? String(+was - 1) : "";
      const queued = flown || inQueue(on);
      tr("STEPPED", k, up, v, "queued", queued, on.id, on.startedAt! - T0, "just", tab.just && tab.just - T0);
      t.n[k] = queued ? [v] : [...(t.n[k] ?? []), v];
      if (k === "rir") seen.rir++;
      else seen.changed++;
    };
    let begun: {
      entry: string;
      exerciseId: string | null;
      /** The sets done there when it began. */
      had: number;
      from: number;
      sx?: number;
      right?: number;
      reps?: string;
    } | null = null;
    /** The finder open for «Cambia», on which exercise. */
    let finding: string | null = null;
    /** The last set taken off, and whether its «Togli» was only the phone's. */
    let taken: { t: Truth; queued: boolean; n: number; see: typeof tab.see } | null =
      null;
    const log: string[] = [];
    const told = (no: string | null) =>
      no && "seed " + seed + " " + no + " · " + log.join(" ");
    for (let k = 0; k < 60 && !over && !fault; k++) {
      const what = pick(22);
      const see = tab.see!;
      log.push(what + "@" + (Date.now() - T0));
      tr("step", what, "tab", tabs.indexOf(tab), "said", see.said().text, "begun", begun, "word", see.word());
      if (begun && s.of(begun.entry).gone) {
        // its «Togli» was on the way when the set began: the clock stops, never another's
        see.read(s.page());
        await wait(1);
        if (record().from !== undefined) return told("runs on an exercise taken off");
        begun = null;
      }
      const { x } = see.card();
      if (what < 8) {
        if (!x) continue;
        if (begun && begun.entry !== x.entryId)
          return told("lit " + x.entryId + ", begun on " + begun.entry);
        if (lit()) see.tap(); // «Fatto»: back on the next one
        const n = Object.fromEntries(
          ["reps", "kg"].map((q) => [q, see.shown(q).replace(",", ".")]),
        );
        see.tap();
        const now = Date.now();
        if (!begun)
          begun = {
            entry: x.entryId,
            exerciseId: x.exerciseId,
            had: x.done.length,
            from: now + 5000,
          };
        else if (x.unilateral && begun.sx === undefined) {
          begun.sx = Math.max(begun.from + 1000, now - 5000);
          begun.right = now + 10_000;
          begun.reps = n["reps"]!;
        } else {
          const from = begun.right ?? begun.from;
          const at = begun.from;
          tab.just = at;
          const rir = see
            .all()
            .flatMap((e) => e.done)
            .find((d) => d.startedAt === at)?.rir;
          truth.push({
            entry: x.entryId,
            exerciseId: x.exerciseId!,
            row: {
              startedAt: begun.from,
              endedAt: Math.max(from + 1000, now - 5000),
              sides: begun.right
                ? expect.objectContaining({ leftEnd: begun.sx, rightStart: begun.right })
                : null,
            },
            n: {
              reps: [begun.reps ?? n["reps"]!],
              kg: [n["kg"]!],
              rir: [String(rir ?? "")],
              ...(begun.reps && { repsDx: [n["reps"]!] }),
            },
            off: "no",
          });
          begun = null;
        }
        // past the setup, or the change: the next tap is the set's
        await wait(11 + pick(20));
        see.shown("reps");
      } else if (what === 8) {
        if (!begun) see.go(pick(s.page().length));
      } else if (what === 9) {
        await load();
        finding = null;
        // not taken up: only with one more set there by now, or another exercise in its place, both
        // from another device
        if (begun && record().from === undefined) {
          const e = tab.see!.all().find((o) => o.entryId === begun!.entry);
          if (e?.exerciseId === begun.exerciseId && e.done.length <= begun.had)
            return told("its clock is lost");
          begun = null;
        }
      } else if (what === 10) {
        // another tab of this phone, once this one's saves are answered
        if (begun) continue;
        await wait(40);
        taken = null;
        tab = tabs[1 - tabs.indexOf(tab)]!;
        finding = null;
        seen.tab++;
        if (!tab.see) await load();
      } else if (what === 11) {
        // «Cambia» or «Togli» on another device: an exercise with no set, any exercise
        const e = s.kept[pick(3)]!;
        if (begun?.entry === e.entryId) continue;
        if (pick(2) === 0)
          s.swap(
            e.entryId,
            e.exerciseId.replace("b", "") + (e.exerciseId.endsWith("b") ? "" : "b"),
          );
        else if (e.gone || s.kept.filter((o) => !o.gone).length > 2)
          s.drop(e.entryId, !e.gone);
        if (pick(2) === 0) see.read(s.page());
      } else if (what === 12) {
        // another device's set
        const e = s.kept[pick(3)]!;
        if (e.gone) continue;
        // done before any of this phone's: the last set, whose RIR is asked, is never theirs
        const from = T0 - 100_000 - truth.length * 10;
        const at = { startedAt: from, endedAt: from + 5, sides: null };
        const n = { reps: "5", rir: "1", kg: "33" };
        const { entryId, exerciseId } = e;
        s.add(e, { ...at, exerciseId, id: "d" + from, position: s.end(e), n });
        truth.push({
          entry: entryId,
          exerciseId,
          row: at,
          n: Object.fromEntries(Object.entries(n).map(([q, v]) => [q, [v]])),
          off: "no",
          theirs: true,
        });
        seen.device++;
        if (pick(2) === 0) see.read(s.page());
      } else if (what === 13) {
        // a set taken off on another device
        const e = s.kept[pick(3)]!;
        const r = e.sets[pick(e.sets.length)];
        if (!r) continue;
        s.untick(e.entryId, r.position, r.id);
        const t = own(r.startedAt)!;
        if (!t) return told("no truth " + JSON.stringify([r, truth]));
        t.off = waiting().some((w) => w.startedAt === r.startedAt && w.back)
          ? "maybe"
          : "yes";
        if (taken?.t === t) t.off = "maybe";
        seen.off++;
      } else if (what === 14) {
        const { n, text } = see.said();
        // «Cambia» undone under a set that runs: it is of the exercise on the screen, as any
        if (begun && text.includes("→")) continue;
        const its = taken?.n === n && taken.see === see;
        // the toast of a tab left behind: gone by the time he is back on it
        if (!its && text.startsWith("Serie tolta")) continue;
        undoing = !its && text.startsWith("Serie salvata");
        if (!see.undo()) undoing = false;
        else if (its && taken) {
          taken.t.off = taken.queued ? "no" : "maybe";
          taken.t.moved = true;
        }
      } else if (what === 15 || what === 16) {
        // a done set's bar, then its numbers; or «Togli»
        if (!x || begun || x.done.length === 0) continue;
        see.bar(pick(x.done.length));
        const on = lit();
        if (!on?.t) continue;
        if (what === 16 && pick(2) === 0) {
          const queued = waiting().some((w) => w.id === on.d.id);
          see.verb("take");
          on.t.off = queued ? "yes" : "maybe";
          on.t.moved = true;
          const before = see.said().n;
          if (!queued) await wait(40);
          // a set saved meanwhile may have the toast
          const { n, text } = see.said();
          if (text.startsWith("Serie tolta") && (queued || n !== before))
            taken = { t: on.t, queued, n, see };
          seen.off++;
        } else {
          const keys = ["reps", "repsDx", "kg", "rir"];
          for (let i = pick(3); i >= 0; i--)
            await step(keys[pick(4)]!, pick(2) === 0, lit()?.d);
        }
      } else if (what === 17) {
        // the RIR asked after the last set
        if (begun || lit() || !see.has("rir")) continue;
        const all = see
          .all()
          .flatMap((e) => e.done)
          .sort((a, b) => b.endedAt! - a.endedAt!);
        const just = all.find((d) => d.startedAt === tab.just);
        await step("rir", pick(2) === 0, just ?? all[0]);
      } else if (what === 18) {
        // «Cambia», here: opened before the set or while it runs, picked now or after it
        if (finding === null) finding = x && see.chip("swap") ? x.entryId : null;
        else if (!begun) {
          finding = null;
          await Promise.race([see.pick("y" + k), wait(30)]).catch(() => {});
        }
      } else if (what === 19) {
        if (!begun && x && s.page().length > 2) see.chip("drop");
        await wait(8);
      } else if (what === 20 && !begun && pick(2) === 0) {
        await Promise.race([see.finish(), wait(60)]);
        if (over) seen.finished++;
      } else online();
      await wait(pick(8));
    }
    const check = (end: boolean): string | null => {
      if (fault) return fault;
      const all = s.kept.flatMap((e) => e.sets.map((r) => ({ e, r })));
      for (const t of truth) {
        const at = all.filter(({ r }) => r.startedAt === t.row.startedAt);
        const here = waiting().filter((o) => o.startedAt === t.row.startedAt);
        const what = JSON.stringify(t) + " waits " + JSON.stringify(here);
        if (at.length > 1) return "stored twice " + what;
        if (at.length === 0) {
          const on = s.of(t.entry);
          const there = !on.gone && on.exerciseId === t.exerciseId;
          if (t.off !== "no") {
            // its exercise gone too, nobody can be asked: «Finisci» says it
            if (end && t.off === "yes" && there && here.some((o) => !o.off))
              return "back " + what;
            continue;
          }
          if (here.length !== 1) return "lost " + what;
          if (end && there) return "not sent " + what;
          continue;
        }
        const [{ e, r }] = at as [(typeof at)[number]];
        if (e.entryId !== t.entry || r.exerciseId !== t.exerciseId)
          return "elsewhere " + what;
        if (end && t.off === "yes" && !t.loose) return "not taken off " + what;
        expect(r).toMatchObject(t.row);
        if (!end || t.loose) continue;
        for (const [q, vs] of Object.entries(t.n))
          if (!vs.map(Number).includes(Number(r.n[q])))
            return "its " + q + " is " + r.n[q] + ", not " + vs + " " + what;
      }
      for (const e of s.kept) {
        const starts = [...e.sets]
          .sort((a, b) => a.position - b.position)
          .filter((r) => !own(r.startedAt)?.moved && !own(r.startedAt)?.theirs)
          .map((r) => r.startedAt);
        if (starts.some((x, i) => i > 0 && x < starts[i - 1]!))
          return (
            "out of order " +
            JSON.stringify(e.sets.map((r) => [r.position, r.startedAt - T0]))
          );
      }
      if (all.some(({ r }) => !own(r.startedAt)))
        return "one more " + JSON.stringify(all);
      return null;
    };
    await wait(90);
    seen.done += truth.length;
    seen.waited += waiting().length;
    const no = check(false);
    if (no) return told(no);
    calm = true;
    await load();
    await wait(90);
    const last = check(true);
    if (last) return told(last);
    // never stuck: what has no exercise left is asked of, then the session finishes
    over = false;
    for (let i = 0; i < truth.length + 2 && !over; i++) {
      await Promise.race([tab.see!.finish(), wait(60)]);
      if (!over && tab.see!.asked()) seen.astray++;
    }
    const stuck = over ? fault : "never finished";
    return told(stuck);
  }

  it("each set is stored once, in order, on its exercise, as it was left, or it waits", async () => {
    const faults: string[] = [];
    for (const k of Object.keys(seen)) seen[k as keyof typeof seen] = 0;
    for (const seed of process.env["SEEDS"]!.split(",").map(Number)) {
      const ended: Parameters<typeof run>[1] = {};
      const no = await run(seed, ended).catch(
        (e: unknown) => "seed " + seed + " " + String((e as Error).stack),
      );
      await ended.shut?.();
      fs.writeFileSync("/home/nzvus/.cache/gym-tr-" + seed + ".txt", out.join("\n") + "\nEND " + no);
      if (no) faults.push(no);
    }
    expect(faults).toEqual([]);
    // the runs did meet what they are for
    for (const [k, n] of Object.entries(seen)) expect([k, n > 20]).toEqual([k, true]);
  }, 300_000);
});
