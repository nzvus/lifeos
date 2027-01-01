"use client";
/**
 * Gym (PAT-63, TR-07, OBJ-77): the clock, the taps and the saves of a session. Live, round K
 * (W-107…W-113; `GymK.tsx`): the head (score, how far, «Finisci»), the exercises's row (a mark per
 * set, judged; held: its verbs), the card (the lit exercise's sets and pause, its time chart; a tap:
 * the session), the foot (tiles, what is asked, the key that is the clock). Over: `GymDone.tsx`.
 * The lit set is the next one; a tap on a done bar lights that one instead: − / + save at each tap with its times kept (ACT-13), «Togli» takes it (W-129 (5)). Each set is saved the moment it ends; a reload resumes it.
 */
import { lazy, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ActionRow,
  Banner,
  ClockKey,
  Confirm,
  F,
  LiveChips,
  useToast,
  type BoxEntry,
  type CubeData,
  type Fact,
  Page,
  Section,
  stored,
} from "@lifeos/kit";
import type { SetInput } from "@lifeos/core/training/write";
import { training } from "@/i18n/training";
import { useLater } from "@/features/later";
import { orPlain } from "./finish-plain";
import type { Findable } from "./GymAdd";
import {
  advance,
  keyClock,
  keyTone,
  rampChoices,
  hourOf,
  restTile,
  secondsLeft,
  setEnd,
  setupEnd,
  setupTile,
  sideStage,
  lastEndedOf,
  lastIndex,
  stepTiles,
  withLast,
} from "./gym-control";
import { chipVerbs, gymVerbs, headVerbs } from "./gym-keys";
import { liveChips, restPlan } from "./gym-k";
import { footSteps, GymCard, GymFoot, GymHead } from "./GymK";
import {
  changed,
  forecastReps,
  nextSet,
  partIndex,
  partKey,
  planAim,
  setKey,
  untyped,
  doneKey,
  type Typed,
} from "./gym-live";
import { afterSet, forgetGym, recallSet, rememberSet, resumed } from "./gym-parts";
import { restAfterLast, workDone, type FirstSide } from "./gym-parts";
import { askedSteps, footCounts, usePairSteps, useSets, type AskStep } from "./gym-tiles";
import { loadKeys, timed } from "./present";
import { signal, useAwake, useNow, usePausaPush, useSide } from "./use-gym";
import { useOwn } from "./use-own";
import { usePoi } from "./use-poi";
import { asDone, shownOf } from "./gym-sent";
import { label as setLabel } from "./session-cube";
import { inTurn, useSent } from "./use-sent";
import { useTyped } from "./use-typed";
import { shownCube, useRir, whoseRir } from "./use-rir";
import type { DoneSet, GymActions, GymExercise, Phase, Sides } from "./gym-types";

const W = training.gym;
// The end's sheet and the box of a session over: scripts asked for once a live one is drawn (W-237).
const find = () => import("./GymAdd").then((m) => m.GymAdd);
const end = () => import("./FinishSheet").then((m) => m.FinishSheet);
const over = () => import("./GymDone").then((m) => ({ default: m.GymDone }));
const GymDone = lazy(over);

export type { DoneSet, GymActions, GymExercise, Phase } from "./gym-types";

export function Gym({
  session,
  exercises: read,
  catalog,
  actions: sent,
  onOpen,
}: {
  session: {
    id: string;
    /** The routine's name and the box's head: the minutes so far, the score growing live. */
    entry: BoxEntry;
    startedAt: number | null;
    done: boolean;
    readiness: number | null;
    warmupRestS: number;
    transitionS: number;
    /** His own seconds a rep (learnt): for the time left on the strip. */
    secPerRep: number;
    /** What came before the session, each a tile (ATT-144). */
    before: Fact[];
    /** The session as its cube (PAT-106): every exercise, what is done and what is proposed. */
    cube: CubeData;
    /** The week's sets by muscle, for the end's rows; `toAdd`: the advice tile's lines (TR-34). */
    week: CubeData["groups"];
    toAdd: string[];
    /** The routine when today's exercises or order differ from it: offered to save. */
    routine: { name: string } | null;
  };
  exercises: GymExercise[];
  /** His exercises, each with its closed box (the «+»'s rows, W-117). */
  catalog: Findable[];
  actions: GymActions;
  onOpen?: (entryId: string | null) => void;
}) {
  const live = !session.done;
  useLater(over, { wanted: live });
  const [error, setError] = useState<string | null>(null);
  // the word of a change not stored goes at the next one sent
  const actions = inTurn(sent, () => setError(null));
  const { say, toast } = useToast();
  // The sets done, saved behind (W-54 (1)): drawn done at once, and kept until they are stored.
  const unsent = useSent({
    sessionId: session.id,
    read,
    actions: sent,
    failed: setError,
    saved: ({ id, entryId, endedAt, input }, place) =>
      say(
        W.saved(input.warmup) + " · " + read.find((e) => e.entryId === entryId)?.name,
        async () => {
          const off = await actions.untick(entryId, place, id);
          if (off) {
            unsent.gone(id);
            setJust(null);
            // its own pausa ends with it; a set begun since goes on
            setPhase((p) =>
              p.kind === "rest" && p.from === endedAt ? { kind: "idle" } : p,
            );
          }
          return off;
        },
      ),
  });
  const [exercises, setSets] = useSets(unsent.exercises, actions.sets);
  const open = (e: GymExercise) =>
    !e.skipped && workDone(e) < Math.max(1, e.proposed.length);
  const firstOpen = exercises.findIndex(open);
  // the lit exercise, by its own id: another device's «Togli» before it never moves a set that runs
  const spotOf = (i: number) => ({ i, id: exercises[i]?.entryId });
  const [spot, setSpot] = useState(spotOf(Math.max(0, firstOpen)));
  const found = exercises.findIndex((e) => e.entryId === spot.id);
  const at = found === -1 ? Math.min(spot.i, Math.max(0, exercises.length - 1)) : found;
  const setAt = (i: number) => setSpot(spotOf(i));
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const now = useNow();
  useAwake(live);
  const [busy, setBusy] = useState(false);
  // RIR as he steps it (W-129 (3)): on the set just done, saved or still on its way
  const { changeRir, withRir, carried } = useRir(actions, unsent.change);
  // «Finisci» opens the summary; the session ends only from there.
  const [ending, setEnding] = useState(false);
  const FinishSheet = orPlain(useLater(end, { wanted: live, now: ending }));
  // «Finisci» stopped by a set whose exercise is no more there: asked whether to take it off
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  // A done set tapped on its bar (`doneKey`): lit, its numbers on the step tiles (ACT-13).
  const [fix, setFix] = useState<string | null>(null);
  // The set just done: its RIR is asked after an exercise's last one (TR-32).
  const [just, setJust] = useState<{ entryId: string; endedAt: number } | null>(null);
  // The lit set's numbers as he changed them, for that set only; the ramps' lengths he chose.
  const draft = useTyped(session.id);
  const { typed, setTyped, warmN } = draft;
  const [finding, setFinding] = useState<"add" | "swap" | null>(null);
  const GymAdd = useLater(find, { wanted: live, now: !!finding });
  // An exercise's chip held (Q-364 (a)): its verbs grow out of it.
  const [held, setHeld] = useState(false);
  const setStart = useRef<number | null>(null);
  // the pausa's and the setup's length as stepped, by exercise
  const { restOf, setupOf, putRest, putSetup } = useOwn({
    sessionId: session.id,
    phase,
    setPhase,
    setStart,
    actions,
    failed: setError,
  });
  // one side at a time (TR-13), sx done: its start, end and reach; then the keys set dx's (two rows)
  const first = useRef<FirstSide | null>(null);
  const poi = usePoi({ actions, catalog, say, holds: unsent.holds, no: setError });

  const x = exercises[at];
  useLayoutEffect(() => onOpen?.(x?.entryId ?? null), [onOpen, x?.entryId]);
  // the ones the page has not read back yet
  const flying = (e: GymExercise) => e.done.filter((d) => d.flown);
  const fixed =
    exercises
      .flatMap((e) => e.done.map((d) => ({ e, d })))
      .find(({ e, d }) => doneKey(e.entryId, d) === fix) ?? null;
  /** The saved set the control is on, when it is not the next one. */
  const past = fixed;

  // The ramp: the proposed one, or the length he stepped to (TR-03).
  const ramps = x ? rampChoices(x.warmups, x.ramps) : [];
  const warmDone = x ? x.done.filter((d) => d.warmup).length : 0;
  const warmLen = x ? (warmN[x.entryId] ?? x.warmups.length) : 0;
  const ramp = ramps.find((r) => r.length === warmLen) ?? x?.warmups ?? [];
  const warmable = !!x && workDone(x) === 0 && !x.skipped;
  const next = x ? nextSet({ ...x, warmups: [...ramp] }) : null;

  const nextKey = x && next ? setKey(x, next.warmup, ramp.length) : "";
  const key = fixed ? "fix:" + fix : nextKey;
  const mine: Typed = typed.key === key ? typed : { key };
  const perDb = past ? past.d.loadEntry === "per_dumbbell" : !!x?.dumbbells;
  const isTimed = past
    ? past.d.durationS !== null && past.d.reps === null
    : timed(x?.pattern ?? null);
  const base = past
    ? { reps: past.d.reps, dur: past.d.durationS, kg: past.d.loadKg }
    : {
        // on the forecast from the set just done (Q-429 (a)); the plan judges it (`aim`)
        reps: (x && next && !next.warmup ? forecastReps(x) : null) ?? next?.reps ?? null,
        dur: next?.durationS ?? null,
        kg: next?.loadKg ?? null,
      };
  const reps = mine.reps ?? base.reps;
  const dur = mine.dur ?? base.dur;
  const kg = mine.kg ?? (base.kg != null ? Number(base.kg) / (perDb ? 2 : 1) : null);
  const warm = !!next?.warmup;
  // A set's clock (one side at a time: `first`, `sideStage`): kept on the phone too, so a reload or a killed tab resumes it.
  const begin = (e: GymExercise, from: number) => {
    setStart.current = from;
    setAt(at);
    const sx = first.current;
    const begun = { entryId: e.entryId, key: nextKey, from };
    rememberSet(session.id, sx ? { ...begun, first: sx } : begun);
  };
  const run = (from: number) => {
    if (!x) return;
    begin(x, from);
    setPhase({ kind: "set", from });
  };
  // «Parti» (TR-62, his W-105): the setup counts down first; the set's clock starts at its
  // end, kept on the phone as the set's start — a reload in the setup finds it again.
  const count = (seconds: number) => {
    const now = Date.now();
    if (!x || seconds <= 0) return run(now);
    begin(x, now + seconds * 1000);
    setPhase({ kind: "setup", from: now, seconds });
  };
  const start = () => {
    if (!x || !live) return;
    first.current = null;
    setFix(null);
    setFinding(null);
    count(setupOf(x));
  };
  // The seconds between «Parti» or sx's end and the clock (TR-62, TR-13).
  const placing = (e: GymExercise) =>
    Math.max(0, (first.current ? e.betweenS : null) ?? setupOf(e));
  // On opening: a set begun before a reload goes on; else the rest after the last saved set.
  useEffect(() => {
    // the sets done that were not stored yet are sent again, and drawn done
    const all = unsent.open();
    if (!live) return forgetGym(session.id);
    draft.back(all);
    const begun = resumed(recallSet(session.id), all);
    if (begun) {
      const { from } = begun;
      first.current = begun.first ?? null;
      setAt(begun.at);
      setStart.current = from;
      // still in its setup (TR-62)
      const seconds = placing(exercises[begun.at]!);
      if (begun.setup) setPhase({ kind: "setup", from: from - seconds * 1000, seconds });
      else setPhase({ kind: "set", from });
      return;
    }
    rememberSet(session.id, null);
    setAt(Math.max(0, all.findIndex(open)));
    const rest = restAfterLast(all, session);
    if (rest) setPhase({ kind: "rest", ...rest });
  }, []);

  /** The set that runs is let go. */
  const stop = () => {
    first.current = null;
    setStart.current = null;
    rememberSet(session.id, null);
    const rest = restAfterLast(exercises, session);
    setPhase(rest ? { kind: "rest", ...rest } : { kind: "idle" });
  };
  // its exercise taken off meanwhile: it is never another's
  const orphan = found === -1 && (phase.kind === "setup" || phase.kind === "set");
  useEffect(() => {
    if (!orphan) return;
    stop();
    setError(W.gone);
  }, [orphan]);

  const goTo = (i: number) => {
    setFix(null);
    setAt(i);
  };

  /** The set as the keys set it, when it began and ended (his tap less the setup, TR-62);
   * its clock let go. */
  const taken = (
    e: GymExercise,
  ): {
    startedAt: number | null;
    endedAt: number;
    sides: Sides | null;
    input: SetInput;
  } => {
    const sx = first.current;
    const startedAt = sx?.from ?? setStart.current;
    // two sides (TR-13): sx to its tap, dx from the change's end
    const sides =
      sx && setStart.current !== null
        ? { leftEnd: sx.end, rightStart: setStart.current, left: sx.count }
        : null;
    first.current = null;
    setStart.current = null;
    rememberSet(session.id, null);
    // a working set starts on the RIR of the one before it (Q-423 (a))
    const rir = warm ? null : carried(e.entryId, e.done);
    return {
      startedAt,
      // a pair's end is dx's: never before a second after dx began
      endedAt: setEnd(Date.now(), setupOf(e), sides?.rightStart ?? startedAt),
      sides,
      input: {
        reps: isTimed || reps === null ? "" : String(reps),
        loadKg: kg === null ? "" : String(kg),
        rir: rir === null ? "" : String(rir),
        durationS: isTimed && dur !== null ? String(dur) : "",
        warmup: warm,
        perDumbbell: perDb,
      },
    };
  };
  /**
   * A new set done (W-54 (1), his 2 Dec «c'è un caricamento… rallenta tutto»): drawn done, the
   * pausa begun and the next exercise chosen on the tap; saved behind (`useSent`). One not saved is
   * said and waits, drawn done: the next set goes on.
   */
  const tickNow = (e: GymExercise) => {
    setError(null);
    const after = afterSet(exercises, at, warm, session);
    // the pausa he stepped on this exercise, before the page reads it back
    const { next: to, ...rest } =
      after.seconds === e.restS ? { ...after, seconds: restOf(e) } : after;
    const { entryId, exerciseId } = e;
    const set = { id: crypto.randomUUID(), entryId, exerciseId, ...taken(e) };
    draft.done(key);
    unsent.add(set);
    setJust({ entryId, endedAt: set.endedAt });
    if (to === -1) setPhase({ kind: "idle" });
    else setPhase({ kind: "rest", from: set.endedAt, ...rest });
    if (to !== at && to !== -1) setAt(to);
  };
  const tick = async () => {
    if (!x) return;
    if (x.unilateral && phase.kind === "set" && !first.current) {
      const from = setStart.current ?? phase.from;
      const end = setEnd(Date.now(), setupOf(x), from);
      first.current = { from, end, count: isTimed ? dur : reps };
      return count(placing(x));
    }
    return tickNow(x);
  };

  const elapsed = now !== null && phase.kind !== "idle" ? (now - phase.from) / 1000 : 0;
  // the setup over: one buzz «via», the set's clock from that instant (TR-62)
  const via = now !== null && !orphan ? setupEnd(phase, now) : null;
  useEffect(() => {
    if (via === null) return;
    signal();
    run(via);
    // the clock drives it: only the instant matters
  }, [via]);
  useSide(phase, elapsed, undefined);
  usePausaPush(live && !(busy && (ending || removing)), phase); // finished, deleted: no pausa
  const side = sideStage(!!x?.unilateral, phase.kind, first.current !== null);

  // − / +: the next set's numbers stay on the phone until it is done; a saved one's go to
  // the server at each tap, its times kept (ACT-13) — that number alone, so a tap never
  // overwrites the one before it. Not stored: the page's own number again, and why.
  const put = (k: "reps" | "dur" | "kg", v: number) => {
    const t: Typed = { ...mine, [k]: Math.round(v * 100) / 100 };
    if (!fixed) return draft.type(t);
    const { e, d } = fixed;
    const input = changed(d, { [k]: t[k] });
    // one not known stored: drawn and sent with what waits on it
    if (unsent.change(d, { input })) return setTyped(untyped(key, k, mine[k]));
    setTyped(t);
    void stored(
      () => actions.change(e.entryId, d.position, input, d.id),
      (why) => {
        setTyped(untyped(key, k, t[k]));
        setError(why);
      },
    );
  };
  const steps =
    live && x && (past || next)
      ? stepTiles({
          timed: isTimed,
          reps,
          dur,
          kg,
          perDb,
          ...loadKeys(past?.e ?? x),
          put,
        })
      : [];

  // Which set the control is on, in words.
  const nth = (r: { e: GymExercise; d: DoneSet }) =>
    r.e.done.filter((s) => s.warmup === r.d.warmup && s.position <= r.d.position).length;
  const label = past
    ? past.d.warmup
      ? W.warm(nth(past), past.e.done.filter((s) => s.warmup).length)
      : W.set(nth(past), Math.max(past.e.proposed.length, workDone(past.e)))
    : next
      ? next.warmup
        ? W.warm(next.n, next.of)
        : W.set(next.n, next.of)
      : "";
  const after = exercises.find((e, i) => i > at && open(e));
  // the last time beside each number: that working set of his last time (§20)
  const li = past ? (past.d.warmup ? -1 : nth(past) - 1) : lastIndex(next);
  // a done pair lit: its reps as two tiles, sx · dx (TR-13)
  const shownSteps = withLast(
    usePairSteps({
      steps,
      fixed,
      save: actions.side,
      waiting: unsent.change,
      failed: setError,
    }),
    li >= 0 ? (past?.e ?? x)?.lastSets[li] : undefined,
    perDb,
  );
  const nowPart = session.cube.parts[at];
  // after a reload: the last set that ended, as the rest is rebuilt from it
  const lastEnded = lastEndedOf(exercises);
  // the set just done, saved or still on its way (W-129 (3): never the one before it)
  const justOn = just && exercises.find((e) => e.entryId === just.entryId);
  const justDone = justOn?.done.find((d) => d.endedAt === just?.endedAt);
  const done = justOn && justDone ? { e: justOn, d: justDone } : lastEnded;

  // What is asked beside the key, a tile (TR-32, TR-33, W-116): `askedSteps`.
  const asked = askedSteps({
    live,
    fixed: withRir(fixed),
    quiet: phase.kind === "set",
    // in its pausa — and after the session's last set, which has none (W-129 (3))
    after:
      phase.kind === "rest" || (phase.kind === "idle" && just !== null)
        ? withRir(done)
        : null,
    whose: (r) => whoseRir(r, x),
    fresh: exercises.every((e) => e.done.length === 0),
    readiness: session.readiness,
    change: changeRir,
    failed: setError,
    ready: (v) => void stored(() => actions.readiness(session.id, v), setError),
  });

  // The key that is the clock: its word is what a tap does (TR-07).
  const { clock, share } = keyClock(phase, elapsed);
  const time = clock && side !== null ? W.side[side] + " " + clock : clock;
  const openFind = () => {
    poi.setSwapping(null);
    setFinding(finding === "add" ? null : "add");
  };
  /** The session finished, reopened, deleted: the server opens its page; not done, said, and the
   * key is there again. */
  const leave = async (go: () => Promise<unknown>) => {
    setBusy(true);
    if (!(await draft.leave(go, say))) setBusy(false);
  };
  const main = !live
    ? {
        label: W.resume,
        busy,
        onClick: () => leave(() => actions.reopen(session.id)),
      }
    : fixed
      ? {
          // a past set says it is past: its hour on the key (W-105, Claude's list 1)
          label: fixed.d.endedAt !== null ? W.fixedAt(hourOf(fixed.d.endedAt)) : W.fixed,
          onClick: () => setFix(null),
        }
      : phase.kind === "setup"
        ? { label: W.go, onClick: () => run(Date.now()) }
        : phase.kind === "set"
          ? { label: W.done, busy, onClick: () => void tick() }
          : x && next
            ? {
                label: warm ? W.startWarm(next.n) : W.start(next.n),
                aria: W.startAria + x.name + ", " + label,
                onClick: start,
              }
            : { label: W.add, onClick: openFind };

  // skip and change: on the chip held now (Q-364 (a)); each closes the held row
  const skip = async () => {
    setHeld(false);
    if (!x) return;
    const to = after ? exercises.indexOf(after) : -1;
    if ((await poi.skip(x, !x.skipped)) && !x.skipped && to !== -1) goTo(to);
  };
  const swap = () => {
    setHeld(false);
    poi.setSwapping(finding === "swap" ? null : (x ?? null));
    setFinding(finding === "swap" ? null : "swap");
  };
  const verbs = gymVerbs({
    live,
    running: phase.kind === "set",
    fixed: !!fixed,
    on: {
      take: async () => {
        if (!fixed) return;
        setFix(null);
        // the rest counted from this set ends with it
        if (phase.kind === "rest" && fixed.d === lastEnded?.d) setPhase({ kind: "idle" });
        const back = unsent.takeOff(fixed.d);
        if (back) return say(W.taken(fixed.e.name), back);
        if (await poi.take(fixed.e, fixed.d)) unsent.gone(fixed.d.id);
      },
      cancel: stop,
      remove: () => setRemoving(true),
    },
  });

  const minutes =
    live && session.startedAt && now !== null
      ? Math.round((now - session.startedAt) / 60_000)
      : null;
  const adv = advance(
    exercises,
    at,
    session.cube.parts.map((p) => p.hue),
  );
  // The lit set's column on the cube: a saved one's own, else the first still to do.
  const place = (r: { e: GymExercise; d: DoneSet } | null) =>
    r && r.e === x ? r.e.done.indexOf(r.d) : -1;
  const lit = x ? (place(fixed) !== -1 ? place(fixed) : x.done.length) : -1;
  const cube = shownCube({
    cube: session.cube,
    exercises,
    flying: (e) => flying(e).map(shownOf),
    at,
    x,
    warmToDo: live && warmable ? ramp.slice(warmDone) : [],
    // the next column as the keys set it, while he steps them
    // — and between his two taps, its first side done (TR-13)
    keyed:
      !past &&
      // typed, or started on a forecast that is not the plan: the column says the keys' number
      (mine.reps !== undefined ||
        mine.kg !== undefined ||
        reps !== (next?.reps ?? null) ||
        side === 0 ||
        side === 2)
        ? {
            reps: isTimed ? null : reps,
            kg: kg === null ? null : kg * (perDb ? 2 : 1),
            warmup: warm,
            ...(side === 0 || side === 2
              ? { sidesDone: 1 as const, sx: first.current?.count ?? null }
              : {}),
          }
        : null,
  });
  // «Elimina la sessione», asked first: live (the head's held name) or over (the foot's)
  const confirm = (
    <Confirm
      open={removing}
      question={W.removeAsk}
      detail={W.removeDetail}
      verb={W.remove}
      busy={busy}
      onCancel={() => setRemoving(false)}
      onConfirm={() => leave(() => actions.remove(session.id))}
    />
  );

  // a set not stored whose exercise another device changed or took off
  const lone = unsent.astray;
  const loneName = catalog.find((c) => c.id === lone?.exerciseId)?.name ?? W.count;

  // Round K (W-107…W-113): the head, the exercises's row, the card, the foot; a session over: its box
  // the lit exercise's counts while no set runs (Q-376 (a)), in the place of «in posizione»
  const counts: AskStep[] =
    // not in the change between two sides either: the set is running (TR-13)
    live && x && !fixed && phase.kind !== "set" && side !== 0
      ? footCounts({
          x,
          ramps,
          ramp: ramp.length,
          warmDone,
          warmable,
          sets: (n) => setSets(x.entryId, n, setError),
          warm: (n) => draft.warm(x.entryId, n),
        })
      : [];

  if (live) {
    const setVerbs = verbs.filter((v) => ["take", "cancel"].includes(v.key));
    const foot = footSteps(
      shownSteps,
      x && !fixed
        ? [
            restTile(restOf(x), (s) => putRest(x, s)),
            // the setup's length, changed in every state (TR-62; W-129 (1): it was there only
            // while a set ran)
            setupTile(setupOf(x), (s) => putSetup(x, s)),
          ]
        : [],
      [...asked, ...counts],
      x?.unilateral && !fixed ? side : undefined,
    );
    const now = { session, exercises, phase: phase.kind };
    const running = phase.kind === "set" || phase.kind === "setup";
    return (
      <Page running="train">
        <Section ground="live" label={W.place}>
          <GymHead
            entry={session.entry}
            parts={adv.parts}
            note={
              nowPart?.groups[0]
                ? {
                    ...(nowPart.hue ? { hue: nowPart.hue } : {}),
                    name: nowPart.groups[0],
                    left: W.left(
                      F.num(
                        Math.round(secondsLeft(exercises, session, restOf) / 60),
                        "min",
                      ),
                    ),
                  }
                : null
            }
            verbs={headVerbs({ running, remove: () => setRemoving(true) })}
            onFinish={() => (setAsking(false), setEnding(true))}
          />
          <LiveChips
            label={W.chips}
            chips={liveChips(cube, exercises)}
            lit={x ? partKey(x, at) : null}
            pick={(k) => goTo(partIndex(k))}
            add={{ label: W.add, onClick: openFind }}
            onHold={(k) => {
              goTo(partIndex(k));
              setHeld(true);
            }}
            {...(held && x
              ? {
                  held: {
                    key: partKey(x, at),
                    label: W.heldRow,
                    shut: W.close,
                    onShut: () => setHeld(false),
                    verbs: chipVerbs({
                      x,
                      running,
                      on: {
                        skip: () => void skip(),
                        swap,
                        drop: () => (setHeld(false), void poi.drop(x)),
                      },
                    }),
                  },
                }
              : {})}
          />
          {finding && GymAdd && (
            <GymAdd
              catalog={catalog}
              onClose={() => setFinding(null)}
              label={
                finding === "swap" && poi.swapping
                  ? W.findSwap(poi.swapping.name)
                  : W.find
              }
              onPick={async (id) => {
                setFinding(null);
                if (await poi.swapTo(id)) return;
                if (await poi.add(session.id, id)) goTo(exercises.length);
              }}
            />
          )}
          {error && <Banner text={error} />}
          <GymCard
            cube={cube}
            at={at}
            x={x}
            exercises={exercises}
            title={session.entry.title}
            lit={lit}
            rest={restPlan(x, x ? restOf(x) : 90, session, lastEnded?.e)}
            aim={planAim(past ? null : next)}
            onPick={(i) => {
              // a bar never starts a set nor ends a pausa (W-129 (4)): the key is the clock's
              // only door; a done bar lights, tapped again (or one to do) it goes back
              const d = x?.done[i];
              const pick = x && d ? doneKey(x.entryId, d) : null;
              // on the exercise it is drawn on, should the one before it come back («Annulla»)
              setAt(at);
              setFix(pick === fix ? null : pick);
            }}
          />
        </Section>
        <GymFoot label={label || W.row} hue={cube.parts[at]?.hue} steps={foot} now={now}>
          <ClockKey
            {...main}
            {...(time ? { clock: time } : {})}
            share={share}
            {...(keyTone(phase, elapsed) ? { tone: keyTone(phase, elapsed)! } : {})}
          />
          {setVerbs.length > 0 && <ActionRow actions={setVerbs} />}
        </GymFoot>
        {ending && !(asking && lone) && (
          <FinishSheet
            exercises={exercises}
            cube={cube}
            week={session.week}
            onPick={(k) => (setEnding(false), goTo(partIndex(k)))}
            routine={session.routine}
            onSaveRoutine={() => stored(() => actions.saveRoutine(session.id), say)}
            minutes={minutes}
            busy={busy}
            onBack={() => setEnding(false)}
            // the sets that wait first: one still not stored, and the session goes on
            onFinish={() =>
              leave(async () => {
                const why = await unsent.all();
                setAsking(why !== null);
                return why ?? actions.finish(session.id);
              })
            }
          />
        )}
        {lone && (
          <Confirm
            open={ending && asking}
            question={loneName + " · " + setLabel(asDone(lone, 0))}
            detail={W.notSaved}
            verb={W.take}
            onCancel={() => setEnding(false)}
            onConfirm={() => {
              setAsking(false);
              say(W.taken(loneName), unsent.takeOff(lone) ?? undefined);
            }}
          />
        )}
        {confirm}
        {toast}
      </Page>
    );
  }

  // the session over: its box, «Riprendi» at the foot
  return (
    <GymDone
      entry={session.entry}
      before={session.before}
      toAdd={session.toAdd}
      minutes={minutes}
      count={W.countOf(adv.made, adv.total)}
      cube={cube}
      start={x ? partKey(x, at) : null}
      mark={x && lit !== -1 ? { part: partKey(x, at), index: lit } : null}
      onPick={(k) => goTo(partIndex(k))}
      onSet={(part, i) => {
        const e = exercises[partIndex(part)];
        const d = e?.done[i];
        if (e && d) setFix(doneKey(e.entryId, d));
      }}
      error={error}
      main={main}
      verbs={verbs}
    >
      {confirm}
      {toast}
    </GymDone>
  );
}
