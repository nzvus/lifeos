"use client";
/**
 * Palestra (PAT-63, TR-07, OBJ-77; Q-101 (a), his «yc» 29 Nov): the sessione's own Box, open
 * and running — the one `PlanBox` every place draws, through `planBox` (PAT-108). Its cube on
 * top, zoomed on the esercizio of now (done solid, proposed dashed, the last time behind,
 * PAT-106); under it one row of tiles for the set of now, in two states:
 * - **serie**: the clock, the load and the reps (each held to change, PAT-13), one primary
 *   «Serie fatta»;
 * - **pausa**: the clock against the planned rest, the serie just done against the last time
 *   and the record (ACT-14), then the next set — its tile is the primary — and what comes after.
 * A tap on a bar of the cube changes that serie where it is, its times kept (ACT-13); a tap on
 * another esercizio goes there. Each set is saved the moment it ends; a reload resumes the set
 * or the rest from the saved instants. The server actions arrive as props.
 */
import { useEffect, useRef, useState } from "react";
import {
  ActionRow,
  Confirm,
  CriteriaTiles,
  Cube,
  F,
  FactRow,
  Find,
  InfoTile,
  PageHeader,
  Timer,
  useToast,
  type BoxEntry,
  type CubeData,
  type Fact,
  type PlanAction,
  type TimerPhase,
} from "@lifeos/kit";
import type { ProposedSet } from "@/core/training/plan";
import type { SetInput } from "@/core/training/write";
import { training } from "@/i18n/training";
import { FinishSheet } from "./FinishSheet";
import { doneFacts, nextSet, partIndex, partKey } from "./gym-live";
import { afterSet, recallSet, rememberSet, restAfterLast, workDone } from "./gym-parts";
import { fixFacts, readyFact, rirFact, setFacts } from "./gym-tiles";
import { timed } from "./present";
import { signal, useAwake, useNow } from "./use-gym";
import { usePoi } from "./use-poi";

const W = training.gym;

export type DoneSet = {
  position: number;
  reps: number | null;
  loadKg: string | null;
  rir: number | null;
  durationS: number | null;
  warmup: boolean;
  loadEntry: string;
  /** The rest measured before it, in seconds, when both sets were timed. */
  restBeforeS: number | null;
  /** When it ended (epoch ms): a reload resumes the rest after the last set. */
  endedAt: number | null;
};
export type GymExercise = {
  entryId: string;
  exerciseId: string | null;
  name: string;
  pattern: string | null;
  /** What picks its drawing (the movement and the equipment, icons.md §2). */
  of: { pattern?: string; equipment?: string };
  unilateral: boolean;
  /** Its load is typed per dumbbell. */
  dumbbells: boolean;
  proposed: ProposedSet[];
  /** Skipped for today («Salta»). */
  skipped: boolean;
  /** The warm-up sets proposed before the first work set (TR-03), lightest first. */
  warmups: { reps: number; loadKg: string }[];
  /** The working sets of its last time, set by set (TR-20). */
  lastSets: { reps: number | null; loadKg: string | null }[];
  /** The most reps he did at each load before today, by `loadKey` (TR-23). */
  records: Record<string, number>;
  /** The rest after a working set, and where it comes from in words. */
  restS: number;
  restWords: string;
  /** Unilateral: one side's seconds and the change between sides. */
  sideS: number | null;
  betweenS: number | null;
  done: DoneSet[];
};
export type GymActions = {
  /** Saves a set; the error in words, or null. */
  tick: (
    entryId: string,
    position: number,
    input: SetInput,
    timing?: { startedAt?: number | null },
  ) => Promise<string | null>;
  /** Changes a saved set's numbers, its times kept (ACT-13). */
  change: (entryId: string, position: number, input: SetInput) => Promise<string | null>;
  untick: (entryId: string, position: number) => Promise<boolean>;
  add: (sessionId: string, exerciseId: string) => Promise<boolean>;
  finish: (sessionId: string) => Promise<void>;
  /** «Salta» an exercise for today (true), or put it back (false). */
  skip: (exerciseEntryId: string, skip: boolean) => Promise<boolean>;
  /** «Cambia»: another exercise in its place; the one it was, for «Annulla». */
  swap: (exerciseEntryId: string, exerciseId: string) => Promise<string | null>;
  /** «Salva nella scheda»: today's exercises and order become the scheda's. */
  saveRoutine: (sessionId: string) => Promise<boolean>;
  /** «Riprendi»: a finished session in progress again. */
  reopen: (sessionId: string) => Promise<void>;
  /** «Elimina la sessione»: to the trash. */
  remove: (sessionId: string) => Promise<void>;
  readiness: (sessionId: string, value: number | null) => Promise<boolean>;
};

/** A verb of the screen: the primary and what undoes it sit in the foot, the rest in the row. */
type Act = {
  key: string;
  label: string;
  onClick: () => void;
  aria?: string;
  pressed?: boolean;
  primary?: boolean;
  busy?: boolean;
};

/** TR-07: before or between (idle), a serie running, a pausa. */
export type Phase =
  | { kind: "idle" }
  | { kind: "set"; from: number }
  | { kind: "rest"; from: number; seconds: number; words: string };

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
    context: string;
    startedAt: number | null;
    done: boolean;
    dayHref: string;
    readiness: number | null;
    warmupRestS: number;
    transitionS: number;
    /** What came before the session, each a tile (ATT-144). */
    before: Fact[];
    /** The session as its cube (PAT-106): every esercizio, what is done and what is proposed. */
    cube: CubeData;
    /** «Cosa aggiungere» lines for the end summary (TR-34). */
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
  const [error, setError] = useState<string | null>(null);
  const { say, toast } = useToast();
  // «Finisci» opens the summary; the session ends only from there.
  const [ending, setEnding] = useState(false);
  const [removing, setRemoving] = useState(false);
  // A done serie tapped on its bar: its tiles, held to change (ACT-13).
  const [fix, setFix] = useState<{ entryId: string; position: number } | null>(null);
  // The serie just done, for the pausa's tiles (ACT-14).
  const [just, setJust] = useState<{ entryId: string; position: number } | null>(null);
  // Exercises whose proposed ramp he skipped; the next set marked a warm-up by him.
  const [noWarm, setNoWarm] = useState<ReadonlySet<string>>(new Set());
  const [asWarm, setAsWarm] = useState(false);
  // The next set's numbers as he changed them, for that set only.
  const [typed, setTyped] = useState<{
    key: string;
    reps?: number;
    kg?: number;
    dur?: number;
  }>({ key: "" });
  const [finding, setFinding] = useState<"add" | "swap" | null>(null);
  const setStart = useRef<number | null>(null);
  // A done serie tapped on its bar is changed in the set's section, above the cube: brought
  // into view, or the tap would seem to do nothing.
  const setSection = useRef<HTMLElement>(null);
  useEffect(() => {
    if (fix)
      setSection.current?.scrollIntoView?.({ block: "center", behavior: "smooth" });
  }, [fix]);
  const poi = usePoi({ actions, catalog, say });

  const x = exercises[Math.min(at, exercises.length - 1)];
  const next = x ? nextSet(x, noWarm.has(x.entryId)) : null;
  const key = x && next ? x.entryId + ":" + x.done.length + ":" + next.warmup : "";
  const mine = typed.key === key ? typed : { key };
  const perDb = !!x?.dumbbells;
  const isTimed = timed(x?.pattern ?? null);
  const reps = mine.reps ?? next?.reps ?? null;
  const dur = mine.dur ?? next?.durationS ?? null;
  const kg =
    mine.kg ?? (next?.loadKg != null ? Number(next.loadKg) / (perDb ? 2 : 1) : null);
  const warm = !!next?.warmup || asWarm;

  // A set's clock: kept on the phone too, so a reload or a killed tab resumes it.
  const start = () => {
    if (!x || !live) return;
    const from = Date.now();
    setStart.current = from;
    rememberSet(session.id, { entryId: x.entryId, from });
    setFix(null);
    setFinding(null);
    setPhase({ kind: "set", from });
  };
  // On opening: a set begun before a reload goes on; else the rest after the last saved set.
  useEffect(() => {
    if (!live) return;
    const begun = recallSet(session.id);
    const cur = exercises[at];
    if (begun && cur && begun.entryId === cur.entryId) {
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

  const tick = async () => {
    if (!x) return;
    setBusy(true);
    setError(null);
    const startedAt = setStart.current;
    setStart.current = null;
    rememberSet(session.id, null);
    const input: SetInput = {
      reps: isTimed || reps === null ? "" : String(reps),
      loadKg: kg === null ? "" : String(kg),
      rir: "",
      durationS: isTimed && dur !== null ? String(dur) : "",
      warmup: warm,
      perDumbbell: perDb,
    };
    try {
      const position = x.done.reduce((m, d) => Math.max(m, d.position + 1), 0);
      const err = await actions.tick(x.entryId, position, input, { startedAt });
      if (err) {
        setError(err);
        setPhase({ kind: "idle" });
        return;
      }
      const { next: to, ...rest } = afterSet(exercises, at, warm, session);
      setJust({ entryId: x.entryId, position });
      setAsWarm(false);
      say(W.saved(warm) + " · " + x.name, async () => {
        if (await actions.untick(x.entryId, position)) {
          setJust(null);
          setPhase({ kind: "idle" });
        }
      });
      if (to === -1) setPhase({ kind: "idle" });
      else setPhase({ kind: "rest", from: Date.now(), ...rest });
      if (to !== at && to !== -1) setAt(to);
    } catch {
      setError(W.notSaved);
      setPhase({ kind: "idle" });
    } finally {
      setBusy(false);
    }
  };

  const elapsed = now !== null && phase.kind !== "idle" ? (now - phase.from) / 1000 : 0;
  // One side at a time (TR-13): which part of the set the clock is in.
  const side =
    phase.kind === "set" && x?.sideS != null && x.betweenS != null
      ? elapsed < x.sideS
        ? 1
        : elapsed < x.sideS + x.betweenS
          ? 0
          : 2
      : null;
  const sideSeen = useRef<number | null>(null);
  useEffect(() => {
    if (side !== null && sideSeen.current !== null && side !== sideSeen.current) signal();
    sideSeen.current = side;
  }, [side]);
  // A rest's end beeps, once.
  const restOver = phase.kind === "rest" && elapsed >= phase.seconds;
  useEffect(() => {
    if (restOver && elapsed < (phase.kind === "rest" ? phase.seconds : 0) + 1.2) signal();
    // The clock drives this effect: only the change matters.
  }, [restOver]);

  // The set of now, its numbers held to change (PAT-13): kept on the phone until it is done.
  const draft = (): Fact[] =>
    setFacts({
      timed: isTimed,
      reps,
      durationS: dur,
      kg,
      perDumbbell: perDb,
      save: async (k, v) => {
        setTyped({
          ...mine,
          [k === "loadKg" ? "kg" : k === "durationS" ? "dur" : "reps"]: v,
        });
        return null;
      },
    });
  const change = (e: GymExercise, d: DoneSet, input: SetInput) =>
    actions.change(e.entryId, d.position, input);
  const find = (ref: { entryId: string; position: number } | null) => {
    const e = ref ? exercises.find((y) => y.entryId === ref.entryId) : undefined;
    const d = e?.done.find((s) => s.position === ref?.position);
    return e && d ? { e, d } : null;
  };
  const fixed = find(fix);
  // after a reload: the last serie that ended, as the rest is rebuilt from it
  const lastEnded = exercises
    .flatMap((e) => e.done.map((d) => ({ e, d })))
    .reduce<{ e: GymExercise; d: DoneSet } | null>(
      (m, s) => (s.d.endedAt !== null && s.d.endedAt > (m?.d.endedAt ?? 0) ? s : m),
      null,
    );
  const done = find(just) ?? lastEnded;
  const label = next
    ? next.warmup
      ? W.warm(next.n, next.of)
      : W.set(next.n, next.of)
    : "";
  const after = exercises.find((e, i) => i > at && open(e));

  // The set: the one running, or the next one, its numbers held to change (PAT-13); a done
  // serie tapped on its bar takes its place (ACT-13).
  const setTiles: Fact[] = fixed
    ? fixFacts(fixed.e, fixed.d, change)
    : live && x && next
      ? draft()
      : [];
  // At rest: the serie just done against the last time and the record (ACT-14); RIR, one
  // optional pick on an exercise's last serie (TR-32).
  const doneTiles: Fact[] =
    live && !fixed && phase.kind === "rest" && done
      ? [
          ...doneFacts(done.e, done.d),
          ...(!done.d.warmup && workDone(done.e) >= done.e.proposed.length
            ? [rirFact(done.e, done.d, change)]
            : []),
        ]
      : [];
  // What came before: «come ti senti» until the first set (ATT-20, TR-33), then the context.
  const beforeTiles: Fact[] = [
    ...(live && exercises.every((e) => e.done.length === 0)
      ? [
          readyFact(session.readiness, async (v) =>
            (await actions.readiness(session.id, v)) ? null : W.notSaved,
          ),
        ]
      : []),
    ...session.before,
  ];

  const begun = !!x && x.done.length > 0;
  const acts: Act[] = fixed
    ? [
        { key: "fixed", label: W.fixed, primary: true, onClick: () => setFix(null) },
        {
          key: "take",
          label: W.take,
          onClick: async () => {
            setFix(null);
            await actions.untick(fixed.e.entryId, fixed.d.position);
          },
        },
      ]
    : !live
      ? [
          {
            key: "resume",
            label: W.resume,
            busy,
            onClick: async () => {
              setBusy(true);
              await actions.reopen(session.id);
            },
          },
        ]
      : phase.kind === "set"
        ? [
            {
              key: "done",
              label: W.done,
              primary: true,
              busy,
              onClick: () => void tick(),
            },
            {
              key: "cancel",
              label: W.cancel,
              onClick: () => {
                setStart.current = null;
                rememberSet(session.id, null);
                const rest = restAfterLast(exercises, session);
                setPhase(rest ? { kind: "rest", ...rest } : { kind: "idle" });
              },
            },
          ]
        : [
            ...(x && next
              ? [
                  {
                    key: "start",
                    label: warm ? W.startWarm(next.n) : W.start(next.n),
                    aria: W.startAria + x.name + ", " + label,
                    primary: true,
                    onClick: start,
                  },
                  next.warmup
                    ? {
                        key: "nowarm",
                        label: W.skipWarm,
                        onClick: () => setNoWarm(new Set([...noWarm, x.entryId])),
                      }
                    : {
                        key: "warm",
                        label: W.warmChip,
                        pressed: asWarm,
                        onClick: () => setAsWarm(!asWarm),
                      },
                ]
              : []),
            // an esercizio not begun: do it later, skip it, change it (ACT-15, TR-35)
            ...(x && !begun && after
              ? [
                  {
                    key: "later",
                    label: W.later,
                    onClick: () => goTo(exercises.indexOf(after)),
                  },
                ]
              : []),
            ...(x && !begun
              ? [
                  {
                    key: "skip",
                    label: x.skipped ? W.back : W.skip,
                    onClick: async () => {
                      const to = after ? exercises.indexOf(after) : -1;
                      if ((await poi.skip(x, !x.skipped)) && !x.skipped && to !== -1)
                        goTo(to);
                    },
                  },
                  {
                    key: "swap",
                    label: W.swap,
                    pressed: finding === "swap",
                    onClick: () => {
                      poi.setSwapping(finding === "swap" ? null : x);
                      setFinding(finding === "swap" ? null : "swap");
                    },
                  },
                ]
              : []),
            {
              key: "add",
              label: W.add,
              pressed: finding === "add",
              onClick: () => {
                poi.setSwapping(null);
                setFinding(finding === "add" ? null : "add");
              },
            },
            { key: "finish", label: W.finish, onClick: () => setEnding(true) },
          ];
  // The foot holds the screen's primary and what undoes it; the row holds the other verbs,
  // the trash last — never while a set runs.
  const main = acts.filter(
    (a) => a.primary || ["cancel", "take", "resume"].includes(a.key),
  );
  const verbs: PlanAction[] = [
    ...acts
      .filter((a) => !main.includes(a))
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      .map(({ primary, busy, ...a }) => a),
    ...(live && phase.kind === "set"
      ? []
      : [
          {
            key: "remove",
            label: W.remove,
            danger: "delete" as const,
            onClick: () => setRemoving(true),
          },
        ]),
  ];
  const minutes =
    live && session.startedAt && now !== null
      ? Math.round((now - session.startedAt) / 60_000)
      : null;

  const score = session.entry.score;
  const timer: TimerPhase =
    phase.kind === "set"
      ? { kind: "running", from: phase.from, seconds: null }
      : phase.kind === "rest"
        ? { kind: "countdown", from: phase.from, seconds: phase.seconds }
        : { kind: "idle" };

  return (
    <main className="k-page k-live fam-train">
      <PageHeader
        title={session.entry.title}
        context={[W.place, session.context, minutes !== null ? F.num(minutes, "min") : ""]
          .filter(Boolean)
          .join(" · ")}
        back={{ label: "Oggi", href: session.dayHref }}
        of={{ fam: "train", kind: "session" }}
      />
      {/* 1 — the clock: what he looks at, seven minutes in ten (the study's block A) */}
      {live && (
        <Timer
          phase={timer}
          elapsed={elapsed}
          idle={minutes !== null ? minutes * 60 : null}
          tone={phase.kind}
          label={
            phase.kind === "set"
              ? side === null
                ? label
                : label + " · " + W.side[side]
              : phase.kind === "rest"
                ? restOver
                  ? W.restOver
                  : W.rest
                : W.idle
          }
          // the esercizio is the next section's title: said once
          help={phase.kind === "rest" ? phase.words : ""}
        />
      )}
      {/* 2 — the set: the one running or the next, or a done one being changed */}
      {setTiles.length > 0 && (
        <section ref={setSection} className="k-section g2" aria-label={W.row}>
          <h2>{fixed ? W.fixing : (x?.name ?? "")}</h2>
          {!fixed && phase.kind !== "set" && <span className="k-cap">{label}</span>}
          <FactRow facts={setTiles} label={W.row} />
          {error && <InfoTile text={error} doubt />}
        </section>
      )}
      {/* 3 — at rest: the serie just done, compared */}
      {doneTiles.length > 0 && (
        <section className="k-section g2" aria-label={W.justDone}>
          <h2>{W.justTitle}</h2>
          <FactRow facts={doneTiles} label={W.justDone} />
        </section>
      )}
      {/* 4 — the session's cube: every esercizio, the one of now zoomed (PAT-106) */}
      <section className="k-section g2" aria-label={W.cube}>
        <h2>{W.cube}</h2>
        <Cube
          // keyed by the esercizio of now: the cube opens zoomed on it again
          key={"cube:" + at}
          d={session.cube}
          {...(x ? { start: partKey(x, at) } : {})}
          onPick={(k) => k !== null && goTo(partIndex(k))}
          onSet={(part, i) => {
            const e = exercises[partIndex(part)];
            const d = e?.done[i];
            if (e && d) setFix({ entryId: e.entryId, position: d.position });
            else if (phase.kind !== "set") start();
          }}
        />
        {after && !fixed && phase.kind !== "set" && (
          <FactRow
            facts={[{ key: "after", label: W.after, shown: after.name }]}
            label={W.after}
          />
        )}
      </section>
      {/* 5 — the voto, growing as he goes (TR-50) */}
      {score && score.value !== null && (
        <section className="k-section g2" aria-label={W.voto}>
          <h2>{W.voto}</h2>
          <CriteriaTiles data={score} />
        </section>
      )}
      {/* 6 — what came before (ATT-144) */}
      {beforeTiles.length > 0 && (
        <section className="k-section g2" aria-label={W.before}>
          <h2>{W.before}</h2>
          <FactRow facts={beforeTiles} label={W.before} />
        </section>
      )}
      {/* 7 — the other verbs, the trash last */}
      {verbs.length > 0 && (
        <section className="k-section g2" aria-label={W.verbs}>
          <ActionRow actions={verbs} />
          {finding && live && (
            <Find
              items={catalog}
              label={
                finding === "swap" && poi.swapping
                  ? W.findSwap(poi.swapping.name)
                  : W.find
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
      )}
      {/* the screen's one primary, under the thumb, always in view */}
      {main.length > 0 && (
        <div className="k-pagefoot">
          {main.map((a) => (
            <button
              key={a.key}
              type="button"
              className={"k-btn " + (a.primary ? "primary" : "secondary")}
              aria-busy={!!a.busy}
              disabled={!!a.busy}
              {...(a.aria ? { "aria-label": a.aria } : {})}
              onClick={a.onClick}
            >
              {a.label}
            </button>
          ))}
        </div>
      )}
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
