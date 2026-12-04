"use client";
/**
 * Palestra (PAT-63, TR-07, OBJ-77; his 29–30 Nov, proposal §14, §16, §18): the whole screen, in
 * the sessione's own look, in three parts.
 * - **Over**, what informs (`LiveStrip`): «serie n di N», a segment per esercizio, the muscle
 *   of now in its colour and the time left, «Finisci».
 * - **The ground**: the sessione's own Box, open — its cube zoomed on the esercizio of now
 *   (done solid, to do dashed, the last time behind, PAT-106), **the lit serie ringed**; the
 *   exercises' chips; the voto's row; one tile with the criterion that lost most and what to
 *   do about it (Q-121 (a)).
 * - **Under**, fixed at the foot (`LiveFoot`): the lit serie's numbers as step tiles (− n +,
 *   the last time faint beside each), then the one key that is the clock (`ClockKey`, its
 *   colour the state), the pausa's length (− / + 15 s, kept for the esercizio) and the rare
 *   verbs.
 * The lit serie is the next one; a tap on a done bar lights that one instead: − / + save at
 * each tap with its times kept (ACT-13), «Rifai» puts it back «to do» in its place (Q-120 (a)),
 * «Togli» takes it. Each set is saved the moment it ends; a reload resumes the set or the rest
 * from the saved instants. The server actions arrive as props.
 */
import { useEffect, useRef, useState } from "react";
import {
  ActionRow,
  ClockKey,
  Confirm,
  F,
  FactRow,
  Find,
  LiveFoot,
  LiveStrip,
  PlanBox,
  StepTiles,
  useToast,
  type BoxEntry,
  type CubeData,
  type Fact,
} from "@lifeos/kit";
import type { SetInput } from "@/core/training/write";
import { at as under, planBox } from "@/features/box/plan";
import { training } from "@/i18n/training";
import { FinishSheet } from "./FinishSheet";
import {
  advance,
  keyClock,
  keyTone,
  liveCube,
  lowestAdvice,
  rampChoices,
  hourOf,
  rampStep,
  restTile,
  secondsLeft,
  serieEnd,
  setupEnd,
  setupTile,
  stepTiles,
  withLast,
  withShown,
  type Shown,
} from "./gym-control";
import { gymVerbs } from "./gym-keys";
import { liveRow } from "./gym-row";
import { asInput, nextSet, partIndex, partKey } from "./gym-live";
import { afterSet, recallSet, rememberSet, restAfterLast, workDone } from "./gym-parts";
import { readyFact, rirFact } from "./gym-tiles";
import { timed } from "./present";
import { signal, useAwake, useNow, useSide } from "./use-gym";
import { usePoi } from "./use-poi";
import type { DoneSet, GymActions, GymExercise, Phase } from "./gym-types";

const W = training.gym;

export type { DoneSet, GymActions, GymExercise, Phase } from "./gym-types";

type Ref = { entryId: string; position: number };
type Typed = { key: string; reps?: number; kg?: number; dur?: number };
const round = (v: number) => Math.round(v * 100) / 100;

export function Gym({
  session,
  exercises,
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
  catalog: { id: string; name: string; aliases?: string[] }[];
  actions: GymActions;
}) {
  const live = !session.done;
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
  const [saving, setSaving] = useState<{ entryId: string; position: number; s: Shown }[]>(
    [],
  );
  const [error, setError] = useState<string | null>(null);
  const { say, toast } = useToast();
  // «Finisci» opens the summary; the session ends only from there.
  const [ending, setEnding] = useState(false);
  const [removing, setRemoving] = useState(false);
  // A done serie tapped on its bar: lit, its numbers on the step tiles (ACT-13).
  const [fix, setFix] = useState<Ref | null>(null);
  // A done serie put back «to do» in its place («Rifai», Q-120 (a)): saved again only when done.
  const [redo, setRedo] = useState<Ref | null>(null);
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
  const again = fixed ? null : find(redo);
  /** The saved serie the control is on, when it is not the next one. */
  const past = fixed ?? again;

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
    : again
      ? "redo:" + again.e.entryId + ":" + again.d.position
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
        reps: next?.reps ?? null,
        dur: next?.durationS ?? null,
        kg: next?.loadKg ?? null,
      };
  const reps = mine.reps ?? base.reps;
  const dur = mine.dur ?? base.dur;
  const kg = mine.kg ?? (base.kg != null ? Number(base.kg) / (perDb ? 2 : 1) : null);
  const warm = again ? again.d.warmup : !!next?.warmup;

  // A set's clock: kept on the phone too, so a reload or a killed tab resumes it.
  const run = (from: number) => {
    if (!x) return;
    setStart.current = from;
    rememberSet(session.id, { entryId: x.entryId, from });
    setPhase({ kind: "set", from });
  };
  // «Parti» (TR-62, his W-105): the setup counts down first; the serie's clock starts at its
  // end, kept on the phone as the serie's start — a reload in the setup finds it again.
  const start = () => {
    if (!x || !live) return;
    const now = Date.now();
    const seconds = setupOf(x);
    setFix(null);
    setFinding(null);
    if (seconds <= 0) return run(now);
    setStart.current = now + seconds * 1000;
    rememberSet(session.id, { entryId: x.entryId, from: now + seconds * 1000 });
    setPhase({ kind: "setup", from: now, seconds });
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
    setRedo(null);
    setAt(i);
  };

  /** The serie as the keys set it, when it began and ended (his tap less the setup, TR-62);
   * its clock let go. */
  const taken = (
    e: GymExercise,
  ): { startedAt: number | null; endedAt: number; input: SetInput } => {
    const startedAt = setStart.current;
    setStart.current = null;
    rememberSet(session.id, null);
    return {
      startedAt,
      endedAt: serieEnd(Date.now(), setupOf(e), startedAt),
      input: {
        reps: isTimed || reps === null ? "" : String(reps),
        loadKg: kg === null ? "" : String(kg),
        rir: "",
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
    const { startedAt, endedAt, input } = taken(e);
    // its place: after the saved ones and the ones still being saved
    const position = [
      ...e.done.map((d) => d.position),
      ...flying(e).map((v) => v.position),
    ].reduce((m, p) => Math.max(m, p + 1), 0);
    const shown: Shown = {
      reps: isTimed ? null : reps,
      kg: kg === null ? null : kg * (perDb ? 2 : 1),
      warmup: warm,
    };
    const from = at;
    const after = afterSet(exercises, at, warm, session);
    // the pausa he stepped on this esercizio, before the page reads it back
    const { next: to, ...rest } =
      after.seconds === e.restS ? { ...after, seconds: restOf(e) } : after;
    setSaving((v) => [...v, { entryId: e.entryId, position, s: shown }]);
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
      const err = await actions.tick(e.entryId, position, input, { startedAt, endedAt });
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
    const e = again?.e ?? x;
    // a new serie is shown done at once and saved behind (W-54 (1)); one done again waits
    if (!again) return tickNow(e);
    setBusy(true);
    setError(null);
    const { startedAt, endedAt, input } = taken(e);
    try {
      // a serie done again takes its own place
      const position = again.d.position;
      const err = await actions.tick(e.entryId, position, input, { startedAt, endedAt });
      if (err) {
        setError(err);
        setPhase({ kind: "idle" });
        return;
      }
      setJust({ entryId: e.entryId, position });
      setRedo(null);
      say(W.saved(warm) + " · " + e.name);
      setPhase({
        kind: "rest",
        from: endedAt,
        seconds: restOf(e),
        words: e.restWords,
      });
    } catch {
      setError(W.notSaved);
      setPhase({ kind: "idle" });
    } finally {
      setBusy(false);
    }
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
  const side = useSide(phase, elapsed, x);

  const change = (e: GymExercise, d: DoneSet, input: SetInput) =>
    actions.change(e.entryId, d.position, input);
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
  const li = past
    ? past.d.warmup
      ? -1
      : nth(past) - 1
    : next && !next.warmup
      ? next.n - 1
      : -1;
  const shownSteps = withLast(
    steps,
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
  const rests =
    live && x && !fixed && phase.kind === "setup"
      ? [setupTile(setupOf(x), putSetup)]
      : live && x && !fixed && phase.kind !== "set"
        ? [restTile(restOf(x), putRest)]
        : [];
  const nowPart = session.cube.parts[at];
  // after a reload: the last serie that ended, as the rest is rebuilt from it
  const lastEnded = exercises
    .flatMap((e) => e.done.map((d) => ({ e, d })))
    .reduce<{ e: GymExercise; d: DoneSet } | null>(
      (m, s) => (s.d.endedAt !== null && s.d.endedAt > (m?.d.endedAt ?? 0) ? s : m),
      null,
    );
  const done = find(just) ?? lastEnded;

  // What is asked beside the key, a tile: RIR on a lit past serie and after an exercise's
  // last one (TR-32); «come ti senti» before the first set (ATT-20, TR-33).
  const asked: Fact[] = !live
    ? []
    : fixed
      ? fixed.d.warmup
        ? []
        : [rirFact(fixed.e, fixed.d, change)]
      : again || phase.kind === "set"
        ? []
        : phase.kind === "rest" && done && !done.d.warmup
          ? [rirFact(done.e, done.d, change)]
          : exercises.every((e) => e.done.length === 0)
            ? [
                readyFact(session.readiness, async (v) =>
                  (await actions.readiness(session.id, v)) ? null : W.notSaved,
                ),
              ]
            : [];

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
          : x && (again || next)
            ? {
                label: warm
                  ? W.startWarm(again ? nth(again) : next!.n)
                  : W.start(again ? nth(again) : next!.n),
                aria: W.startAria + x.name + ", " + label,
                onClick: start,
              }
            : { label: W.add, onClick: openFind };

  // later, skip and change: on the chip held now (Q-364 (a)); each closes the held row
  const later = () => {
    setHeld(false);
    if (after) goTo(exercises.indexOf(after));
  };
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
    empty: exercises.every((e) => e.done.length === 0),
    running: phase.kind === "set",
    fixed: !!fixed,
    again: !!again,
    warm: warmable
      ? {
          more: rampStep(ramps, ramp.length, 1, warmDone),
          less: rampStep(ramps, ramp.length, -1, warmDone),
        }
      : { more: null, less: null },
    on: {
      redo: () => {
        setRedo(fix);
        setFix(null);
      },
      take: async () => {
        if (!fixed) return;
        setFix(null);
        // the rest counted from this serie ends with it
        if (phase.kind === "rest" && fixed.d === lastEnded?.d) setPhase({ kind: "idle" });
        await actions.untick(fixed.e.entryId, fixed.d.position);
      },
      cancel: () => {
        if (again) return setRedo(null);
        setStart.current = null;
        rememberSet(session.id, null);
        const rest = restAfterLast(exercises, session);
        setPhase(rest ? { kind: "rest", ...rest } : { kind: "idle" });
      },
      warm: (n: number) => x && setWarmN({ ...warmN, [x.entryId]: n }),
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
      : place(again) !== -1
        ? place(again)
        : x.done.length + flying(x).length
    : -1;
  // the series being saved, drawn done on their own esercizio (W-54 (1))
  const saved = exercises.reduce(
    (c, e, i) =>
      flying(e).length
        ? withShown(
            c,
            i,
            e,
            flying(e).map((v) => v.s),
            null,
          )
        : c,
    session.cube,
  );
  // the next column as the keys set it, while he steps them (W-54 (1))
  const stepped = !past && (mine.reps !== undefined || mine.kg !== undefined);
  const cube = withShown(
    liveCube(
      saved,
      at,
      x,
      live && warmable ? ramp.slice(warmDone) : [],
      place(again) === -1 ? null : place(again),
    ),
    at,
    x,
    [],
    stepped
      ? {
          reps: isTimed ? null : reps,
          kg: kg === null ? null : kg * (perDb ? 2 : 1),
          warmup: warm,
        }
      : null,
  );
  // the «?» is in the advice tile (Q-121 (a)), not a key of its own
  const { how, ...score } = session.entry.score ?? {};
  // the week's «da aggiungere» is for the end, not while he trains (W-105, Claude's list 4):
  // live, only the voto's lowest criterion once there is a voto (Q-121 (a))
  const advice = session.entry.score
    ? lowestAdvice(session.entry.score.parts, session.toAdd)
    : !live && session.toAdd[0]
      ? { title: W.adviceAdd, text: session.toAdd[0] }
      : null;
  const idleFacts = !live || exercises.every((e) => e.done.length === 0);

  return (
    <main className="k-page">
      <section className="k-section g2" aria-label={W.place}>
        <LiveStrip
          label={W.session}
          count={{ label: W.count, shown: W.countOf(adv.made, adv.total) }}
          parts={[]}
          {...(live ? { out: { label: W.finish, onClick: () => setEnding(true) } } : {})}
          {...(live && nowPart?.groups[0]
            ? {
                note: {
                  ...(nowPart.hue ? { hue: nowPart.hue } : {}),
                  name: nowPart.groups[0],
                  left: W.left(
                    F.num(
                      Math.round(secondsLeft(exercises, session, restOf) / 60),
                      "min",
                    ),
                  ),
                },
              }
            : {})}
        />
        <PlanBox
          entry={{
            ...session.entry,
            ...(session.entry.score
              ? { score: score as typeof session.entry.score }
              : {}),
            ...(minutes !== null ? { value: F.num(minutes, "min") } : {}),
          }}
          startOpen
          rail={false}
          {...planBox("session", {
            instruments: under("exercises", [
              {
                // keyed by the esercizio of now: the cube opens zoomed on it again
                key: "cube:" + at,
                cube,
                ...(x ? { start: partKey(x, at) } : {}),
                ...(x && lit !== -1
                  ? { mark: { part: partKey(x, at), index: lit } }
                  : {}),
                onPick: (k: string | null) => k !== null && goTo(partIndex(k)),
                ...(live
                  ? {
                      live: liveRow({
                        exercises,
                        shares: adv.parts.map((p) => p.done),
                        add: openFind,
                        hold: (k) => {
                          goTo(partIndex(k));
                          setHeld(true);
                        },
                        held: held && x ? { x, after } : null,
                        on: {
                          later,
                          skip: () => void skip(),
                          swap,
                          close: () => setHeld(false),
                        },
                      }),
                    }
                  : {}),
                onSet: (part: string, i: number) => {
                  const e = exercises[partIndex(part)];
                  const d = e?.done[i];
                  if (e && d && d.position !== again?.d.position) {
                    setRedo(null);
                    setFix({ entryId: e.entryId, position: d.position });
                  } else if (phase.kind !== "set") start();
                },
              },
            ]),
            // what came before the session, until its first set and once it is over (ATT-144)
            ...(idleFacts && session.before.length > 0
              ? { facts: under("now", session.before) }
              : {}),
            bands: [
              ...(error
                ? under("note", [{ key: "error", note: { text: error, doubt: true } }])
                : []),
              ...(advice
                ? under("note", [
                    {
                      key: "advice",
                      note: {
                        ...advice,
                        ...(how ? { why: { href: how, label: W.how } } : {}),
                      },
                    },
                  ])
                : []),
            ],
          })}
          factsLabel={W.row}
        />
        {finding && live && (
          <Find
            items={catalog}
            label={
              finding === "swap" && poi.swapping ? W.findSwap(poi.swapping.name) : W.find
            }
            hour={new Date().getHours()}
            autoFocus
            onPick={async (c) => {
              setFinding(null);
              if (await poi.swapTo(c.id)) return;
              if (await actions.add(session.id, c.id)) goTo(exercises.length);
            }}
          />
        )}
      </section>
      <LiveFoot
        label={W.row}
        fam={session.entry.fam}
        steps={shownSteps}
        stepsLabel={label}
      >
        <ClockKey
          {...main}
          {...(live && time ? { clock: time } : {})}
          share={live ? share : 1}
          {...(live && keyTone(phase, elapsed) ? { tone: keyTone(phase, elapsed)! } : {})}
        />
        {asked.length > 0 && <FactRow facts={asked} label={asked[0]!.label} />}
        <StepTiles label={W.rest} steps={rests} />
        <ActionRow actions={verbs} />
      </LiveFoot>
      {ending && live && (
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
      {toast}
    </main>
  );
}
