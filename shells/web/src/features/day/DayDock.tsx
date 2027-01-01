"use client";
/**
 * The day's dock, «Al volo» (PAT-99; his 29 Nov: «il dock va completamente ripensato e deve
 * essere modificabile e personalizzabile»): what is still worth a tap today — his «assunzioni»
 * at their dose, the day's steps, the water — one chip each, none with a fixed place. A chip
 * leaves when its thing is done for the day (`core/account/dock` `dockLeft`: «una specie di
 * consiglio»). One tap logs, the toast says it with «Annulla». The steps (ACT-19, BD-40): a
 * tap of «+500» is a new reading; a tap of the count types it whole (W-123: two targets, no hold).
 * The pencil («Modifica», W-156) turns the strip into its own edit (his «yc» on Q-98 (a); rule 05: no pop-up):
 * what is in the dock and its order, what is outside, each step — saved as he goes.
 */
import { useEffect, useRef, useState } from "react";
import {
  Dock,
  F,
  useWaits,
  type DockChip,
  type DockStepTile,
  type DockThing,
  type GlyphOf,
  onDock,
} from "@lifeos/kit";
import {
  DOCK_STEPS,
  DOCK_WATER,
  dockBack,
  stepBy,
  STEPS_STEP,
  type Dock as DockPrefs,
  type DockStep,
} from "@lifeos/core/account/dock-row";
import { AddThings, useAddThings, type HeldAdd } from "@/features/add/AddThings";
import { askField, askOf, sayOf } from "./day-toast";
import { addOnce } from "@/features/add/one-add";
import { undoOf, type Made, type StepsAsk, type Tap } from "@/features/add/things-view";
import { common } from "@/i18n/common";
import { add as AW } from "@/i18n/add";
import { repeat as REPEAT } from "@/i18n/repeat";
import { useWaterHere } from "./water-here";

const W = common.dock;

type Quick = {
  foodId: string;
  name: string;
  /** «1 capsula», «3 g». */
  dose: string;
  of?: GlyphOf;
};

/** The taps of the edit are saved when they pause this long. */
const SAVE_MS = 600;
const STEPS_OF: GlyphOf = { fam: "train", kind: "steps" };
const WATER_OF: GlyphOf = { fam: "drink", kind: "water" };

export type { DockPrefs };
/** The day's steps read anew: the reading's id, its «Annulla» token and the count now. */
export type DockSteps = (
  day: string,
  count: StepsAsk,
  tap?: Tap,
) => Promise<{ id: string; undo: string | null; count: number } | null>;

export function DayDock({
  day,
  drawnToday = false,
  row,
  whole,
  all,
  dock,
  steps,
  guess = false,
  water,
  actions,
  add,
}: {
  day: string;
  /** The day was today when the page was drawn (`Tap`). */
  drawnToday?: boolean;
  /** The add the dock is, open (PAT-99, Q-131 (a)): the things the page brought (Q-265 (a)). */
  add?: HeldAdd<"onClose">;
  /** What is still worth a tap today, in order: ids of «assunzioni», the steps, the water. */
  row: readonly string[];
  /** The same before anything left: what is in his dock (the edit lists it whole). */
  whole: readonly string[];
  /** Every «assunzione» he could put in. */
  all: readonly Quick[];
  dock: DockPrefs;
  /** The day's steps as the day reads them (BD-40); null: none yet. */
  steps: number | null;
  /** The steps hold his usual steps beyond the walks, not read yet (Q-478 (a)): «≈» before them. */
  guess?: boolean;
  /** The day has water to log (an area with food). */
  water: boolean;
  actions: {
    /** A thing logged: its id and its «Annulla» token (Q-544 (a)). */
    logIntake: (day: string, foodId: string, tap?: Tap) => Promise<Made | null>;
    logSteps: DockSteps;
    addWater: (ml: 250 | 500, tap?: Tap) => Promise<Made | null>;
    /** «Annulla» of a write that answered its token (PAT-21, Q-544 (a)). */
    revert: (token: string) => Promise<boolean>;
    save: (dock: DockPrefs) => Promise<DockPrefs>;
  };
}) {
  // taken here, not when the add opens: the phone holds the list from the page's first paint
  const { things, scores } = useAddThings(add);
  const [say, ask] = [sayOf(day), askOf(day)];
  // the two glasses write on the device when it holds his data (acqua-local slice 8)
  const glasses = useWaterHere(day)?.acts ?? {
    add: actions.addWater,
    revert: actions.revert,
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [edit, setEdit] = useState(false);
  const [adding, setAdding] = useState(false);
  // sunk to its search row after a pick (his W-119, Q-382 (a)): the rail behind shows the entry
  const [low, setLow] = useState(false);
  const shut = () => {
    setAdding(false);
    setLow(false);
  };
  // sunk, a tap anywhere but the dock shuts it whole (his «se clicchi altrove si deve abbassare»)
  useEffect(() => {
    if (!low) return;
    const away = (e: PointerEvent) => {
      if (!onDock(e.target)) shut();
    };
    document.addEventListener("pointerdown", away);
    return () => document.removeEventListener("pointerdown", away);
  }, [low]);
  const [mine, setMine] = useState(dock);
  // his row while he edits: what he sees is his last tap, never a save still on its way
  const [order, setOrder] = useState<string[] | null>(null);
  const sent = useRef(0);
  // shown at once, the day's when it comes back
  const [count, setCount] = useState(steps);
  const [guessed, setGuessed] = useState(guess);
  useEffect(() => {
    setCount(steps);
    setGuessed(guess);
  }, [steps, guess]);

  const byId = new Map(all.map((q) => [q.foodId, q]));
  const named = (id: string) => id === DOCK_STEPS || id === DOCK_WATER;
  const has = (id: string) => (id === DOCK_WATER ? water : named(id) || byId.has(id));
  // each tap is kept at once on the screen and saved when the taps pause (or the edit, the dock or
  // the page is left): five taps on a stepper are one save, and only the last answer is taken
  const waiting = useWaits<DockPrefs>((next) => {
    const n = ++sent.current;
    const mineStill = () => n === sent.current && !waiting.has();
    void actions.save(next).then(
      (kept) => mineStill() && setMine(kept),
      () => {
        if (!mineStill()) return;
        setMine(dock);
        setOrder(null);
        say({ text: REPEAT.unanswered });
      },
    );
  }, SAVE_MS);
  useEffect(() => {
    if (!waiting.has()) setMine(dock);
  }, [dock, waiting]);
  const keep = (next: DockPrefs) => {
    setMine(next);
    waiting.keep(next);
  };
  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    await work();
    setBusy(null);
  };

  /** The steps as they are now: a new reading (today), the day's count replaced (a day gone). */
  const read = async (to: StepsAsk): Promise<string | null> => {
    const was = count;
    const what = typeof to === "number" ? [to] : ["+", to.by, to.shown];
    const send = () =>
      addOnce([DOCK_STEPS, day, ...what], (id) =>
        actions.logSteps(day, to, { id, drawnToday }),
      );
    return askField(send, (r) => {
      const total = r.count;
      setCount(total);
      setGuessed(false);
      const undo = async () => {
        setCount(was);
        setGuessed(guess);
        let done = false;
        try {
          done = !r.undo || (await actions.revert(r.undo));
        } finally {
          // not put back: the day still has this reading
          if (!done) {
            setCount(total);
            setGuessed(false);
          }
        }
        return done;
      };
      say({ text: W.steps + " · " + F.num(total, ""), undo });
    });
  };

  const chip = (id: string): DockChip | null => {
    if (id === DOCK_STEPS)
      return {
        key: id,
        of: STEPS_OF,
        name: W.steps,
        // an estimate says so as every one does («≈ 6,50 €»); a reading he types is plain
        ...(count !== null
          ? { value: (guessed ? "≈\u00a0" : "") + F.num(count, "") }
          : {}),
        step: "+" + F.num(mine.step.steps, ""),
        aria: W.stepsTap(count, mine.step.steps),
        busy: busy === id,
        onTap: () =>
          run(id, async () => {
            const refused = await read({ by: mine.step.steps, shown: count ?? 0 });
            if (refused) say({ text: refused });
          }),
        whole: {
          value: count ?? 0,
          save: async (n) => (Math.round(n) === count ? null : read(Math.round(n))),
        },
      };
    if (id === DOCK_WATER) return null;
    const q = byId.get(id);
    return q
      ? {
          key: id,
          ...(q.of ? { of: q.of } : {}),
          name: q.name,
          step: q.dose,
          aria: W.intakeTap(q.name, q.dose),
          busy: busy === id,
          onTap: () =>
            run(id, async () => {
              const made = await ask(() =>
                addOnce([id, day], (made) =>
                  actions.logIntake(day, id, { id: made, drawnToday }),
                ),
              );
              if (made)
                say({
                  text: q.name + " · " + q.dose,
                  undo: undoOf(actions.revert, made),
                });
            }),
        }
      : null;
  };

  // the edit: his dock whole (what left today too), then what he could put in
  const inside = order ?? whole.filter(has);
  const outside = [
    ...[DOCK_STEPS, DOCK_WATER].filter((id) => has(id) && !inside.includes(id)),
    ...all.map((q) => q.foodId).filter((id) => !inside.includes(id)),
  ];
  const thing = (id: string): DockThing =>
    id === DOCK_STEPS
      ? { key: id, of: STEPS_OF, name: W.steps }
      : id === DOCK_WATER
        ? { key: id, of: WATER_OF, name: W.water }
        : {
            key: id,
            ...(byId.get(id)?.of ? { of: byId.get(id)!.of! } : {}),
            name: byId.get(id)?.name ?? "",
            step: byId.get(id)?.dose ?? "",
          };
  // an order or a place he chose: the whole row becomes his, as it stands
  const place = (pins: string[], off = mine.off) => {
    setOrder(pins);
    keep({ ...mine, pins, off });
  };
  const notch = (of: keyof DockStep, label: string, dir: -1 | 1, by: number) => {
    const step = stepBy(mine.step, of, dir);
    return step
      ? {
          aria: (dir < 0 ? W.less : W.more)(label, by),
          onClick: () => keep({ ...mine, step }),
        }
      : undefined;
  };
  const tile = (
    of: keyof DockStep,
    label: string,
    shown: string,
    by: number,
  ): DockStepTile => {
    const less = notch(of, label, -1, by);
    const more = notch(of, label, 1, by);
    return {
      key: of,
      label,
      shown,
      ...(less ? { less } : {}),
      ...(more ? { more } : {}),
    };
  };
  const toggle = () => {
    if (edit) {
      waiting.flush();
      setOrder(null);
    }
    setEdit(!edit);
  };

  // the water is two chips, his two glasses (Q-385 (a); his 28 days: 250 and 500 ml, and since
  // 5 Dec the 250 tapped two to four times in a row)
  const glass = (ml: 250 | 500): DockChip => ({
    key: DOCK_WATER + ml,
    of: WATER_OF,
    name: W.water,
    step: F.num(ml, "ml"),
    aria: W.waterTap(ml),
    busy: busy === DOCK_WATER + ml,
    onTap: () =>
      run(DOCK_WATER + ml, async () => {
        const made = await ask(() =>
          addOnce([DOCK_WATER, day, ml], (id) => glasses.add(ml, { id, drawnToday })),
        );
        if (made)
          say({
            text: W.water + " · " + F.num(ml, "ml"),
            undo: undoOf(glasses.revert, made),
          });
      }),
  });
  const chips = row.flatMap((id) =>
    id === DOCK_WATER ? [glass(250), glass(500)] : (chip(id) ?? []),
  );
  if (chips.length === 0 && all.length === 0 && !water) return null;
  return (
    <Dock
      label={W.title}
      chips={chips}
      {...(add
        ? {
            add: {
              label: AW.inPlace.title,
              close: AW.inPlace.close,
              on: adding,
              low,
              // low, «+» raises it; else it opens or shuts
              onToggle: () => (low ? setLow(false) : adding ? shut() : setAdding(true)),
              panel: (
                <AddThings
                  {...add}
                  things={things}
                  voti={scores}
                  onClose={shut}
                  onPicked={() => setLow(true)}
                />
              ),
            },
          }
        : {})}
      edit={{
        label: W.edit,
        done: common.verbs.done,
        on: edit,
        onToggle: toggle,
        inside: inside.map(thing),
        outside: outside.map(thing),
        steps: [
          // a step's tile only for a thing that is in the dock
          ...(inside.includes(DOCK_STEPS)
            ? [
                {
                  ...tile(
                    "steps",
                    W.stepsStep,
                    "+" + F.num(mine.step.steps, ""),
                    STEPS_STEP.by,
                  ),
                  // typed by hand (W-48): by hundreds, 100 … 5 000; the water's two glasses are not typed
                  typed: {
                    value: String(mine.step.steps),
                    grouped: true,
                    // typed, it is whole: no other tap to wait for
                    onSet: (n: number) => {
                      keep({
                        ...mine,
                        step: {
                          ...mine.step,
                          steps: Math.min(
                            STEPS_STEP.max,
                            Math.max(
                              STEPS_STEP.min,
                              Math.round(n / STEPS_STEP.by) * STEPS_STEP.by,
                            ),
                          ),
                        },
                      });
                      waiting.flush();
                    },
                  },
                },
              ]
            : []),
        ],
        onBack: (id) => place(dockBack(inside, id)),
        onOut: (id) =>
          place(
            inside.filter((x) => x !== id),
            [...mine.off.filter((x) => x !== id), id],
          ),
        onPut: (id) =>
          place(
            [...inside, id],
            mine.off.filter((x) => x !== id),
          ),
        words: {
          inside: W.inside,
          outside: W.outside,
          steps: W.eachTap,
          back: W.backOf,
          out: W.outOf,
          put: W.putOf,
        },
      }}
    />
  );
}
