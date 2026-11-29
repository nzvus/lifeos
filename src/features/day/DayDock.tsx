"use client";
/**
 * The day's dock, «Al volo» (PAT-99; his 29 Nov: «il dock va completamente ripensato e deve
 * essere modificabile e personalizzabile»): what is still worth a tap today — his «assunzioni»
 * at their dose, the day's passi, the water — one chip each, none with a fixed place. A chip
 * leaves when its thing is done for the day (`core/account/dock` `dockLeft`: «una specie di
 * consiglio»). One tap logs, the toast says it with «Annulla». The passi (ACT-19, BD-40): a
 * tap is a new reading, the count shown plus his step; held, the count is typed whole.
 * «Modifica» opens what he edits: what is in the dock, its order, each step.
 */
import { useEffect, useState } from "react";
import {
  Box,
  Dock,
  F,
  FactRow,
  Sheet,
  useToast,
  type DockChip,
  type GlyphOf,
} from "@lifeos/kit";
import {
  DOCK_STEPS,
  DOCK_WATER,
  STEPS_STEP,
  type Dock as DockPrefs,
} from "@/core/account/dock-row";
import { common } from "@/i18n/common";

const W = common.dock;

export type Quick = {
  foodId: string;
  name: string;
  /** «1 capsula», «3 g». */
  dose: string;
  of?: GlyphOf;
};

const STEPS_OF: GlyphOf = { fam: "train", kind: "steps" };
const WATER_OF: GlyphOf = { fam: "drink", kind: "water" };

export function DayDock({
  day,
  row,
  whole,
  all,
  dock,
  steps,
  water,
  actions,
}: {
  day: string;
  /** What is still worth a tap today, in order: ids of «assunzioni», the passi, the water. */
  row: readonly string[];
  /** The same before anything left: what is in his dock (the edit lists it whole). */
  whole: readonly string[];
  /** Every «assunzione» he could put in. */
  all: readonly Quick[];
  dock: DockPrefs;
  /** The day's passi as the day reads them (BD-40); null: none yet. */
  steps: number | null;
  /** The day has water to log (an area with food). */
  water: boolean;
  actions: {
    logIntake: (day: string, foodId: string) => Promise<string | null>;
    logSteps: (
      day: string,
      total: number,
    ) => Promise<{ id: string; was?: number | null } | null>;
    addWater: (ml: 250 | 500) => Promise<string | null>;
    remove: (id: string) => Promise<boolean>;
    setNum: (id: string, field: string, value: number) => Promise<unknown>;
    save: (dock: DockPrefs) => Promise<DockPrefs>;
  };
}) {
  const { say, toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const [edit, setEdit] = useState(false);
  const [mine, setMine] = useState(dock);
  useEffect(() => setMine(dock), [dock]);
  // shown at once, the day's when it comes back
  const [count, setCount] = useState(steps);
  useEffect(() => setCount(steps), [steps]);

  const byId = new Map(all.map((q) => [q.foodId, q]));
  const named = (id: string) => id === DOCK_STEPS || id === DOCK_WATER;
  const has = (id: string) => (id === DOCK_WATER ? water : named(id) || byId.has(id));
  const keep = (next: DockPrefs) => {
    setMine(next);
    void actions.save(next).then(setMine, () => setMine(dock));
  };
  const run = async (key: string, work: () => Promise<void>) => {
    setBusy(key);
    await work().catch(() => say(W.failed));
    setBusy(null);
  };

  /** The passi as they are now: a new reading (today), the day's count replaced (a day gone). */
  const read = async (total: number): Promise<string | null> => {
    const was = count;
    const r = await actions.logSteps(day, total).catch(() => null);
    if (!r) return W.failed;
    setCount(total);
    say(W.steps + " · " + F.num(total, ""), async () => {
      setCount(was);
      if (r.was === undefined) await actions.remove(r.id);
      else if (r.was !== null) await actions.setNum(r.id, "steps", r.was);
    });
    return null;
  };

  const chip = (id: string): DockChip | null => {
    if (id === DOCK_STEPS)
      return {
        key: id,
        of: STEPS_OF,
        name: W.steps,
        ...(count !== null ? { value: F.num(count, "") } : {}),
        step: "+" + F.num(mine.step.steps, ""),
        aria: W.stepsTap(count, mine.step.steps),
        busy: busy === id,
        onTap: () =>
          run(id, async () => {
            const refused = await read((count ?? 0) + mine.step.steps);
            if (refused) say(refused);
          }),
        whole: {
          value: count ?? 0,
          save: async (n) => (Math.round(n) === count ? null : read(Math.round(n))),
        },
      };
    if (id === DOCK_WATER)
      return {
        key: id,
        of: WATER_OF,
        name: W.water,
        step: "+" + F.num(mine.step.water, "ml"),
        aria: W.waterTap(mine.step.water),
        busy: busy === id,
        onTap: () =>
          run(id, async () => {
            const ml = mine.step.water;
            const made = await actions.addWater(ml);
            if (made) say(W.water + " · " + F.num(ml, "ml"), () => actions.remove(made));
            else say(W.failed);
          }),
      };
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
              const made = await actions.logIntake(day, id);
              if (made) say(q.name + " · " + q.dose, () => actions.remove(made));
              else say(W.failed);
            }),
        }
      : null;
  };

  // the edit: his dock whole (what left today too), then what he could put in
  const inside = whole.filter(has);
  const outside = [
    ...[DOCK_STEPS, DOCK_WATER].filter((id) => has(id) && !inside.includes(id)),
    ...all.map((q) => q.foodId).filter((id) => !inside.includes(id)),
  ];
  const entry = (id: string) =>
    id === DOCK_STEPS
      ? { fam: "train", of: STEPS_OF, title: W.steps }
      : id === DOCK_WATER
        ? { fam: "drink", of: WATER_OF, title: W.water }
        : {
            fam: "drink",
            ...(byId.get(id)?.of ? { of: byId.get(id)!.of! } : {}),
            title: byId.get(id)?.name ?? "",
            meta: byId.get(id)?.dose ?? "",
          };
  const name = (id: string) => entry(id).title;
  // an order or a place he chose: the whole row becomes his, as it stands
  const place = (pins: string[], off = mine.off) => keep({ ...mine, pins, off });

  const chips = row.flatMap((id) => chip(id) ?? []);
  if (chips.length === 0 && all.length === 0 && !water) return null;
  return (
    <Dock
      label={W.title}
      chips={chips}
      edit={{ label: W.edit, onClick: () => setEdit(true) }}
    >
      <Sheet open={edit} title={W.title} meta={W.about} onClose={() => setEdit(false)}>
        <div className="k-stack g2">
          <FactRow
            label={W.eachTap}
            facts={[
              {
                key: DOCK_STEPS,
                label: W.stepsStep,
                shown: "+" + F.num(mine.step.steps, ""),
                edit: {
                  value: mine.step.steps,
                  save: async (n) => {
                    if (n < STEPS_STEP.min || n > STEPS_STEP.max) return W.stepsRange;
                    const steps = Math.round(n / STEPS_STEP.by) * STEPS_STEP.by;
                    keep({ ...mine, step: { ...mine.step, steps } });
                    return null;
                  },
                },
              },
              {
                key: DOCK_WATER,
                label: W.waterStep,
                shown: "+" + F.num(mine.step.water, "ml"),
                choose: {
                  value: String(mine.step.water),
                  options: [250, 500].map((ml) => ({
                    value: String(ml),
                    label: F.num(ml, "ml"),
                  })),
                  save: async (v) => {
                    keep({
                      ...mine,
                      step: { ...mine.step, water: v === "500" ? 500 : 250 },
                    });
                    return null;
                  },
                },
              },
            ]}
          />
          <span className="k-cap">{W.inside}</span>
          {inside.length === 0 && <p className="k-meta">{W.none}</p>}
          {inside.map((id, i) => (
            <Box
              key={id}
              density="row"
              rail={false}
              entry={entry(id)}
              acts={[
                ...(i > 0
                  ? [
                      {
                        label: W.up,
                        aria: W.upOf(name(id)),
                        onClick: () =>
                          place([
                            ...inside.slice(0, i - 1),
                            inside[i]!,
                            inside[i - 1]!,
                            ...inside.slice(i + 1),
                          ]),
                      },
                    ]
                  : []),
                {
                  label: W.out,
                  aria: W.outOf(name(id)),
                  onClick: () =>
                    place(
                      inside.filter((x) => x !== id),
                      [...mine.off.filter((x) => x !== id), id],
                    ),
                },
              ]}
            />
          ))}
          {outside.length > 0 && <span className="k-cap">{W.outside}</span>}
          {outside.map((id) => (
            <Box
              key={id}
              density="row"
              rail={false}
              entry={entry(id)}
              acts={[
                {
                  label: W.put,
                  aria: W.putOf(name(id)),
                  onClick: () =>
                    place(
                      [...inside, id],
                      mine.off.filter((x) => x !== id),
                    ),
                },
              ]}
            />
          ))}
        </div>
      </Sheet>
      {toast}
    </Dock>
  );
}
