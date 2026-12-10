"use client";
/**
 * Palestra (PAT-63, TR-07, OBJ-77): the clock, the taps and the saves of a sessione. Live, round K
 * (his W-107…W-113, 5 Dec; `GymK.tsx`): the head (the row's voto, how far, «Finisci»), the
 * esercizi's row (a mark per serie, judged; held: its verbs), the card (the lit esercizio's
 * serie with the pausa between them, its time chart; a tap: the sessione), the foot (one-line
 * tiles, what is asked, the key that is the clock). Over: its box (`GymDone.tsx`).
 * The lit serie is the next one; a tap on a done bar lights that one instead: − / + save at
 * each tap with its times kept (ACT-13), «Togli» takes it — no «Rifai» (his W-129 (5)). Each set is saved the moment it ends; a reload resumes the set or the rest
 * from the saved instants. The server actions arrive as props.
 */
import { useEffect, useRef, useState } from "react";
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
} from "@lifeos/kit";
import type { SetInput } from "@/core/training/write";
import { nextPosition } from "@/core/engines/training/sides";
import { training } from "@/i18n/training";
import { FinishSheet } from "./FinishSheet";
import { GymDone } from "./GymDone";
import {
  advance,
  keyClock,
  keyTone,
  rampChoices,
  hourOf,
  restTile,
  secondsLeft,
  serieEnd,
  setupEnd,
  setupTile,
  sideStage,
  lastEndedOf,
  lastIndex,
  stepTiles,
  withLast,
  type Shown,
} from "./gym-control";
import { chipVerbs, gymVerbs } from "./gym-keys";
import { liveChips, restPlan } from "./gym-k";
import { footSteps, GymAdd, GymCard, GymFoot, GymHead } from "./GymK";
import { asInput, forecastReps, nextSet, partIndex, partKey, planAim } from "./gym-live";
import { afterSet, recallSet, rememberSet, restAfterLast, workDone } from "./gym-parts";
import { askedSteps, footCounts, usePairSteps, useSets, type AskStep } from "./gym-tiles";
import { timed } from "./present";
import { signal, useAwake, useKeepAlive, useNow, useSide } from "./use-gym";
import { usePoi } from "./use-poi";
import { flownSet, shownCube, useRir, whoseRir } from "./use-rir";
import type { DoneSet, GymActions, GymExercise, Phase, Sides } from "./gym-types";

const W = training.gym;

export type { DoneSet, GymActions, GymExercise, Phase } from "./gym-types";

type Ref = { entryId: string; position: number };
type Typed = { key: string; reps?: number; kg?: number; dur?: number };
const round = (v: number) => Math.round(v * 100) / 100;

export function Gym({
  session,
  exercises: read,
  catalog,
  actions,
}: {
  session: {
    id: string;
    /** The scheda's name and the box's head: the minutes so far, the voto growing live. */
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
    /** The session as its cube (PAT-106): every esercizio, what is done and what is proposed. */
    cube: CubeData;
    /** «Cosa aggiungere» lines (TR-34): for the advice tile and the end summary. */
    toAdd: string[];
    /** The scheda when today's exercises or order differ from it: offered to save. */
    routine: { name: string } | null;
  };
  exercises: GymExercise[];
  /** The person's exercises; `aliases`: names merged into one («Unisci»), found too. */
  /** His esercizi, each with its closed box (the «+»'s rows, W-117). */
  catalog: {
    id: string;
    name: string;
    aliases?: string[];
    uses?: number;
    entry: BoxEntry;
  }[];
  actions: GymActions;
}) {
  const live = !session.done;
  const [exercises, setSets] = useSets(read, actions.sets);
  const open = (e: GymExercise) =>
    !e.skipped && workDone(e) < Math.max(1, e.proposed.length);
  const firstOpen = exercises.findIndex(open);
  const [at, setAt] = useState(firstOpen === -1 ? 0 : firstOpen);
  const [phase, setPhase] = useState<Phase>({ kind: "idle" });
  const now = useNow();
  useAwake(live);
  const [busy, setBusy] = useState(false);
  // Series tapped done, drawn at once while they are saved behind (W-54 (1)): gone when the
  // page reads them back, or taken back with the refusal's word.
  const [saving, setSaving] = useState<
    { entryId: string; position: number; s: Shown; d: DoneSet }[]
  >([]);
  // RIR as he steps it (W-129 (3)): on the serie just done, saved or still on its way
  const { change, changeRir, withRir, land, carried } = useRir(actions);
  const [error, setError] = useState<string | null>(null);
  const { say, toast } = useToast();
  // «Finisci» opens the summary; the session ends only from there.
  const [ending, setEnding] = useState(false);
  const [removing, setRemoving] = useState(false);
  // A done serie tapped on its bar: lit, its numbers on the step tiles (ACT-13).
  const [fix, setFix] = useState<Ref | null>(null);
  // The serie just done: its RIR is asked after an exercise's last one (TR-32).
  const [just, setJust] = useState<Ref | null>(null);
  // How many warm-ups he wants on an exercise, when not the proposed ones (Q-112 (a)).
  const [warmN, setWarmN] = useState<Record<string, number>>({});
  // The lit serie's numbers as he changed them, for that serie only.
  const [typed, setTyped] = useState<Typed>({ key: "" });
  const [finding, setFinding] = useState<"add" | "swap" | null>(null);
  // An esercizio's chip held (Q-364 (a)): its verbs in the row's place.
  const [held, setHeld] = useState(false);
  // The pausa's length as he stepped it, by esercizio (Q-123 (a)): shown at once, saved on it.
  const [restBy, setRestBy] = useState<Record<string, number>>({});
  const restOf = (e: GymExercise) => restBy[e.entryId] ?? e.restS;
  // The setup's length as he stepped it, by esercizio (TR-62): shown at once, saved on it.
  const [setupBy, setSetupBy] = useState<Record<string, number>>({});
  const setupOf = (e: GymExercise) => setupBy[e.entryId] ?? e.setupS;
  const setStart = useRef<number | null>(null);
  const firstFrom = useRef<number | null>(null);
  // one side at a time (TR-13): when the first side ended — the serie is saved as two rows
  const firstEnd = useRef<number | null>(null);
  // what sx reached, kept at the first tap: from then on the keys set dx's (TR-13)
  const firstCount = useRef<number | null>(null);
  const poi = usePoi({ actions, catalog, say });

  const x = exercises[Math.min(at, exercises.length - 1)];
  // the ones the page has not read back yet
  const inFlight = saving.filter(
    (v) =>
      !exercises
        .find((e) => e.entryId === v.entryId)
        ?.done.some((d) => d.position === v.position),
  );
  const flying = (e: GymExercise) => inFlight.filter((v) => v.entryId === e.entryId);
  const find = (ref: Ref | null) => {
    const e = ref ? exercises.find((y) => y.entryId === ref.entryId) : undefined;
    const d = e?.done.find((s) => s.position === ref?.position);
    return e && d ? { e, d } : null;
  };
  const fixed = find(fix);
  /** The saved serie the control is on, when it is not the next one. */
  const past = fixed;

  // The ramp: the proposed one, or the length he stepped to (TR-03).
  const ramps = x ? rampChoices(x.warmups, x.ramps) : [];
  const warmDone = x
    ? x.done.filter((d) => d.warmup).length + flying(x).filter((v) => v.s.warmup).length
    : 0;
  const warmLen = x ? (warmN[x.entryId] ?? x.warmups.length) : 0;
  const ramp = ramps.find((r) => r.length === warmLen) ?? x?.warmups ?? [];
  const warmable = !!x && workDone(x) === 0 && !x.skipped;
  const next = x ? nextSet({ ...x, warmups: [...ramp] }) : null;

  const key = fixed
    ? "fix:" + fixed.e.entryId + ":" + fixed.d.position
    : x && next
      ? x.entryId + ":" + x.done.length + ":" + next.warmup + ":" + ramp.length
      : "";
  const mine: Typed = typed.key === key ? typed : { key };
  const perDb = past ? past.d.loadEntry === "per_dumbbell" : !!x?.dumbbells;
  const isTimed = past
    ? past.d.durationS !== null && past.d.reps === null
    : timed(x?.pattern ?? null);
  const base = past
    ? { reps: past.d.reps, dur: past.d.durationS, kg: past.d.loadKg }
    : {
        // on the forecast from the serie just done (Q-429 (a)); the plan judges it (`aim`)
        reps: (x && next && !next.warmup ? forecastReps(x) : null) ?? next?.reps ?? null,
        dur: next?.durationS ?? null,
        kg: next?.loadKg ?? null,
      };
  const reps = mine.reps ?? base.reps;
  const dur = mine.dur ?? base.dur;
  const kg = mine.kg ?? (base.kg != null ? Number(base.kg) / (perDb ? 2 : 1) : null);
  const warm = !!next?.warmup;
  // A set's clock (one side at a time: `firstFrom`, `sideStage`): kept on the phone too, so a reload or a killed tab resumes it.
  const run = (from: number) => {
    if (!x) return;
    setStart.current = from;
    rememberSet(session.id, { entryId: x.entryId, from: firstFrom.current ?? from });
    setPhase({ kind: "set", from });
  };
  // «Parti» (TR-62, his W-105): the setup counts down first; the serie's clock starts at its
  // end, kept on the phone as the serie's start — a reload in the setup finds it again.
  const count = (seconds: number) => {
    const now = Date.now();
    if (!x || seconds <= 0) return run(now);
    const from = now + seconds * 1000;
    setStart.current = from;
    rememberSet(session.id, { entryId: x.entryId, from: firstFrom.current ?? from });
    setPhase({ kind: "setup", from: now, seconds });
  };
  const start = () => {
    if (!x || !live) return;
    firstFrom.current = null;
    firstEnd.current = null;
    firstCount.current = null;
    setFix(null);
    setFinding(null);
    count(setupOf(x));
  };
  // On opening: a set begun before a reload goes on; else the rest after the last saved set.
  useEffect(() => {
    if (!live) return;
    const begun = recallSet(session.id);
    const cur = exercises[at];
    if (begun && cur && begun.entryId === cur.entryId) {
      // still in its setup (TR-62)
      if (begun.from > Date.now()) {
        const seconds = setupOf(cur);
        setStart.current = begun.from;
        setPhase({ kind: "setup", from: begun.from - seconds * 1000, seconds });
        return;
      }
      if (Date.now() - begun.from < 20 * 60_000) {
        setStart.current = begun.from;
        setPhase({ kind: "set", from: begun.from });
        return;
      }
    }
    const rest = restAfterLast(exercises, session);
    if (rest) setPhase({ kind: "rest", ...rest });
    // Once, on opening: later phases come from his taps.
  }, []);

  const goTo = (i: number) => {
    setFix(null);
    setAt(i);
  };

  /** The serie as the keys set it, when it began and ended (his tap less the setup, TR-62);
   * its clock let go. */
  const taken = (
    e: GymExercise,
  ): {
    rir: number | null;
    startedAt: number | null;
    endedAt: number;
    sides: Sides | null;
    input: SetInput;
  } => {
    const startedAt = firstFrom.current ?? setStart.current;
    // two sides (TR-13): sx to its tap, dx from the change's end
    const sides =
      firstFrom.current !== null && firstEnd.current !== null && setStart.current !== null
        ? {
            leftEnd: firstEnd.current,
            rightStart: setStart.current,
            left: firstCount.current,
          }
        : null;
    firstCount.current = null;
    firstFrom.current = null;
    firstEnd.current = null;
    setStart.current = null;
    rememberSet(session.id, null);
    // a working serie starts on the RIR of the one before it (Q-423 (a))
    const rir = warm
      ? null
      : carried(e.entryId, [...e.done, ...flying(e).map((v) => v.d)]);
    return {
      rir,
      startedAt,
      // a pair's end is dx's: never before a second after dx began
      endedAt: serieEnd(Date.now(), setupOf(e), sides?.rightStart ?? startedAt),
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
   * A new serie done (W-54 (1), his 2 Dec «c'è un caricamento… rallenta tutto»): drawn done, the
   * pausa begun and the next esercizio chosen on the tap; saved behind. A refusal takes it back:
   * the serie undrawn, the control back on its esercizio, the refusal's word.
   */
  const tickNow = async (e: GymExercise) => {
    setError(null);
    const { rir, startedAt, endedAt, sides, input } = taken(e);
    // its place: after the saved ones and the ones still being saved (a pair takes two)
    const position = nextPosition([...e.done, ...flying(e).map((v) => v.d)]);
    const shown: Shown = {
      reps: isTimed ? null : reps,
      kg: kg === null ? null : kg * (perDb ? 2 : 1),
      warmup: warm,
      ...(sides ? { sidesDone: 2 as const, sx: sides.left ?? null } : {}),
    };
    const from = at;
    const after = afterSet(exercises, at, warm, session);
    // the pausa he stepped on this esercizio, before the page reads it back
    const { next: to, ...rest } =
      after.seconds === e.restS ? { ...after, seconds: restOf(e) } : after;
    const d = {
      ...flownSet(position, shown, isTimed ? dur : null, perDb, endedAt, rir),
      sides,
    };
    setSaving((v) => [...v, { entryId: e.entryId, position, s: shown, d }]);
    setJust({ entryId: e.entryId, position });
    if (to === -1) setPhase({ kind: "idle" });
    else setPhase({ kind: "rest", from: endedAt, ...rest });
    if (to !== at && to !== -1) setAt(to);
    const back = (word: string) => {
      setSaving((v) =>
        v.filter((y) => !(y.entryId === e.entryId && y.position === position)),
      );
      setJust(null);
      setAt(from);
      setPhase({ kind: "idle" });
      setError(word);
    };
    try {
      const sent = actions.tick(e.entryId, position, input, {
        startedAt,
        endedAt,
        sides,
      });
      land(e.entryId, position, sent);
      const err = await sent;
      if (err) return back(err);
      say(W.saved(warm) + " · " + e.name, async () => {
        if (await actions.untick(e.entryId, position)) {
          setJust(null);
          setPhase({ kind: "idle" });
        }
      });
    } catch {
      back(W.notSaved);
    }
  };
  const tick = async () => {
    if (!x) return;
    if (x.unilateral && phase.kind === "set" && firstFrom.current === null) {
      firstFrom.current = setStart.current ?? phase.from;
      firstEnd.current = serieEnd(Date.now(), setupOf(x), firstFrom.current);
      firstCount.current = isTimed ? dur : reps;
      return count(Math.max(0, x.betweenS ?? setupOf(x)));
    }
    // a serie is shown done at once and saved behind (W-54 (1))
    return tickNow(x);
  };

  const elapsed = now !== null && phase.kind !== "idle" ? (now - phase.from) / 1000 : 0;
  // the setup over: one buzz «via», the serie's clock from that instant (TR-62)
  const via = now !== null ? setupEnd(phase, now) : null;
  useEffect(() => {
    if (via === null) return;
    signal();
    run(via);
    // the clock drives it: only the instant matters
  }, [via]);
  const alive = useKeepAlive(live, phase, elapsed);
  useSide(phase, elapsed, undefined, alive);
  const side = sideStage(!!x?.unilateral, phase.kind, firstFrom.current !== null);

  // − / +: the next serie's numbers stay on the phone until it is done; a saved one's go to
  // the server at each tap, its times kept (ACT-13) — both numbers sent, so a tap never
  // overwrites the one before it.
  const put = (k: "reps" | "dur" | "kg", v: number) => {
    const t: Typed = { ...mine, [k]: round(v) };
    setTyped(t);
    if (!fixed) return;
    const s = (n: number | undefined) => (n === undefined ? undefined : String(n));
    const sent = { reps: s(t.reps), loadKg: s(t.kg), durationS: s(t.dur) };
    void change(
      fixed.e,
      fixed.d,
      asInput(
        fixed.d,
        Object.fromEntries(Object.entries(sent).filter(([, n]) => n !== undefined)),
      ),
    ).then((err: string | null) => err && setError(err));
  };
  const steps =
    live && x && (past || next)
      ? stepTiles({
          timed: isTimed,
          reps,
          dur,
          kg,
          perDb,
          stepKg: (past?.e ?? x).stepKg,
          put,
        })
      : [];

  // Which serie the control is on, in words.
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
  // the last time beside each number: that working serie of his last time (§20)
  const li = past ? (past.d.warmup ? -1 : nth(past) - 1) : lastIndex(next);
  // a done pair lit: its reps as two tiles, sx · dx (TR-13)
  const failed = () => setError(W.notSaved);
  const shownSteps = withLast(
    usePairSteps({ steps, fixed, save: actions.side, failed }),
    li >= 0 ? (past?.e ?? x)?.lastSets[li] : undefined,
    perDb,
  );
  // the pausa's length, after the key: none while a serie runs or a past one is lit
  const putRest = (seconds: number) => {
    if (!x) return;
    const was = restOf(x);
    setRestBy({ ...restBy, [x.entryId]: seconds });
    // the pausa that runs follows, when it is this esercizio's own
    if (phase.kind === "rest" && phase.seconds === was) setPhase({ ...phase, seconds });
    if (x.exerciseId)
      void actions.rest(x.exerciseId, seconds).then((ok) => ok || setError(W.notSaved));
  };
  // the setup's length while it runs (TR-62): − / + kept for the esercizio
  const putSetup = (seconds: number) => {
    if (!x) return;
    setSetupBy({ ...setupBy, [x.entryId]: seconds });
    if (phase.kind === "setup") {
      setStart.current = phase.from + seconds * 1000;
      rememberSet(session.id, { entryId: x.entryId, from: phase.from + seconds * 1000 });
      setPhase({ ...phase, seconds });
    }
    if (x.exerciseId)
      void actions.setup(x.exerciseId, seconds).then((ok) => ok || setError(W.notSaved));
  };
  const nowPart = session.cube.parts[at];
  // after a reload: the last serie that ended, as the rest is rebuilt from it
  const lastEnded = lastEndedOf(exercises);
  // the serie just done, saved or still on its way (W-129 (3): never the one before it)
  const flown = just
    ? inFlight.find((v) => v.entryId === just.entryId && v.position === just.position)
    : undefined;
  const flownOn = flown && exercises.find((e) => e.entryId === flown.entryId);
  const done = find(just) ?? (flown && flownOn ? { e: flownOn, d: flown.d } : lastEnded);

  // What is asked beside the key, a tile (TR-32, TR-33, W-116): `askedSteps`.
  const asked = askedSteps({
    live,
    fixed: withRir(fixed),
    quiet: phase.kind === "set",
    // in its pausa — and after the sessione's last serie, which has none (W-129 (3))
    after:
      phase.kind === "rest" || (phase.kind === "idle" && just !== null)
        ? withRir(done)
        : null,
    whose: (r) => whoseRir(r, x),
    fresh: exercises.every((e) => e.done.length === 0),
    readiness: session.readiness,
    change: changeRir,
    failed: setError,
    ready: (v) =>
      void actions.readiness(session.id, v).then((ok) => ok || setError(W.notSaved)),
  });

  // The key that is the clock: its word is what a tap does (TR-07).
  const { clock, share } = keyClock(phase, elapsed);
  const time = clock && side !== null ? W.side[side] + " " + clock : clock;
  const openFind = () => {
    poi.setSwapping(null);
    setFinding(finding === "add" ? null : "add");
  };
  const main = !live
    ? {
        label: W.resume,
        busy,
        onClick: async () => {
          setBusy(true);
          await actions.reopen(session.id);
        },
      }
    : fixed
      ? {
          // a past serie says it is past: its hour on the key (W-105, Claude's list 1)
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
        // the rest counted from this serie ends with it
        if (phase.kind === "rest" && fixed.d === lastEnded?.d) setPhase({ kind: "idle" });
        await poi.take(fixed.e, fixed.d);
      },
      cancel: () => {
        setStart.current = null;
        rememberSet(session.id, null);
        const rest = restAfterLast(exercises, session);
        setPhase(rest ? { kind: "rest", ...rest } : { kind: "idle" });
      },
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
  // The lit serie's column on the cube: a saved one's own, else the first still to do.
  const place = (r: { e: GymExercise; d: DoneSet } | null) =>
    r && r.e === x ? r.e.done.findIndex((d) => d.position === r.d.position) : -1;
  const lit = x
    ? place(fixed) !== -1
      ? place(fixed)
      : x.done.length + flying(x).length
    : -1;
  const cube = shownCube({
    cube: session.cube,
    exercises,
    flying: (e) => flying(e).map((v) => v.s),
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
              ? { sidesDone: 1 as const, sx: firstCount.current }
              : {}),
          }
        : null,
  });
  // «Elimina la sessione», asked first: live (a held chip's verb) or over (the foot's)
  const confirm = (
    <Confirm
      open={removing}
      question={W.removeAsk}
      detail={W.removeDetail}
      verb={W.remove}
      busy={busy}
      onCancel={() => setRemoving(false)}
      onConfirm={async () => {
        setBusy(true);
        await actions.remove(session.id);
      }}
    />
  );

  // Round K (W-107…W-113, 5 Dec): one level — the head, the esercizi's row, the card with its two
  // views, the foot. The sessione over keeps the box (no round drew it).
  // the lit esercizio's counts while no serie runs (Q-376 (a)), in the place of «in posizione»
  const counts: AskStep[] =
    // not in the change between two sides either: the serie is running (TR-13)
    live && x && !fixed && phase.kind !== "set" && side !== 0
      ? footCounts({
          x,
          ramps,
          ramp: ramp.length,
          warmDone,
          warmable,
          sets: (n) => setSets(x.entryId, n, () => setError(W.notSaved)),
          warm: (n) => setWarmN({ ...warmN, [x.entryId]: n }),
        })
      : [];

  if (live) {
    const serieVerbs = verbs.filter((v) => ["take", "cancel"].includes(v.key));
    const foot = footSteps(
      shownSteps,
      x && !fixed
        ? [
            restTile(restOf(x), putRest),
            // the setup's length, changed in every state (TR-62; W-129 (1): it was there only
            // while a serie ran)
            setupTile(setupOf(x), putSetup),
          ]
        : [],
      [...asked, ...counts],
      x?.unilateral && !fixed ? side : undefined,
    );
    const now = { session, exercises, phase: phase.kind };
    return (
      <main className="k-page k-liverun fam-train">
        <section className="k-liveground" aria-label={W.place}>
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
            onFinish={() => setEnding(true)}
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
                      running: phase.kind === "set" || phase.kind === "setup",
                      on: {
                        skip: () => void skip(),
                        swap,
                        drop: () => (setHeld(false), void poi.drop(x)),
                        remove: () => setRemoving(true),
                      },
                    }),
                  },
                }
              : {})}
          />
          {finding && (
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
                if (await actions.add(session.id, id)) goTo(exercises.length);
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
              // a bar never starts a serie nor ends a pausa (W-129 (4)): the key is the clock's
              // only door; a done bar lights, tapped again (or one to do) it goes back
              const d = x?.done[i];
              const pick = x && d ? d : null;
              const lit = fix?.entryId === x?.entryId && fix?.position === pick?.position;
              setFix(
                x && pick && !lit
                  ? { entryId: x.entryId, position: pick.position }
                  : null,
              );
            }}
          />
        </section>
        <GymFoot label={label || W.row} hue={cube.parts[at]?.hue} steps={foot} now={now}>
          <ClockKey
            {...main}
            {...(time ? { clock: time } : {})}
            share={share}
            {...(keyTone(phase, elapsed) ? { tone: keyTone(phase, elapsed)! } : {})}
          />
          {serieVerbs.length > 0 && <ActionRow actions={serieVerbs} />}
        </GymFoot>
        {ending && (
          <FinishSheet
            exercises={exercises}
            toAdd={session.toAdd}
            routine={session.routine}
            onSaveRoutine={() => actions.saveRoutine(session.id)}
            minutes={minutes}
            busy={busy}
            onBack={() => setEnding(false)}
            onFinish={async () => {
              setBusy(true);
              await actions.finish(session.id);
            }}
          />
        )}
        {confirm}
        {toast}
      </main>
    );
  }

  // the sessione over: its box, «Riprendi» at the foot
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
        if (e && d) setFix({ entryId: e.entryId, position: d.position });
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
