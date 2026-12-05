"use client";
/**
 * The day's water inside the timeline (the Main board): one box for every
 * drink, at the last one's time (or now), with +250 and +500 ml as its row
 * actions. One tap logs, and the toast says it with «Annulla», as every «assunzione» does (his
 * 15 Nov: no «Ancora +500?», «trattate tutte allo stesso modo»). Open, each drink is a row with
 * its time and a stepper: the amount is changed there, not only added (his 15 Nov «permetti di
 * poter modificare le quantità messe successivamente»; MOD-11).
 */
import { planBox } from "@/features/box/plan";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  Box,
  F,
  PlanBox,
  Stepper,
  useToast,
  type AndamentoData,
  type BoxEntry,
  type PlanAction,
} from "@lifeos/kit";

export type Water = {
  entry: BoxEntry;
  /** Its value's tile grown when open: the week's glasses (§276); null: the box as before. */
  grown?: AndamentoData | null;
  minute: number;
  drinks: { id: string; time: string; ml: number }[];
  /** The server action, bound to the day: the new drink's id, for «Annulla». */
  add: (ml: 250 | 500) => Promise<string | null>;
  /** A drink's ml changed; undefined when refused. */
  setMl: (id: string, ml: number) => Promise<number | null | undefined>;
  remove: (id: string) => Promise<boolean>;
};

/**
 * +250 and +500 ml as two actions (the box's and the dock's): one tap logs, the toast offers
 * «Annulla» (its own short time, the kit's toast).
 */
export function useWaterSteps(
  addMl: Water["add"],
  remove: Water["remove"],
  say: (text: string, undo?: () => unknown) => void,
) {
  const [busy, start] = useTransition();
  const act = (ml: 250 | 500) => ({
    label: "+" + ml,
    aria: "Aggiungi " + ml + " ml",
    onClick: () =>
      start(async () => {
        const id = await addMl(ml).catch(() => null);
        if (id) say("Acqua · " + ml + " ml", () => remove(id));
        else say("Non è stato salvato. Riprova.");
      }),
  });
  return { busy, steps: [act(250), act(500)] };
}

/** One drink: its time and its amount in a stepper; a change is saved after a short pause. */
function Drink({ d, setMl }: { d: Water["drinks"][number]; setMl: Water["setMl"] }) {
  const [v, setV] = useState(String(d.ml));
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const change = (x: string) => {
    setV(x);
    if (timer.current) clearTimeout(timer.current);
    const n = Number(x);
    if (!Number.isInteger(n) || n < 1 || n === d.ml) return;
    timer.current = setTimeout(() => void setMl(d.id, n), 700);
  };
  return (
    <div className="k-line between g2">
      {/* Its page still one tap away: there he removes it or changes its time (audit 15 Nov:
          the link was dropped with the stepper); the time is the link, no «›» (his 19 Nov). */}
      <a
        className="k-link k-body"
        href={"/voce/" + d.id}
        aria-label={"Apri la bevuta delle " + d.time}
      >
        {d.time}
      </a>
      <Stepper
        id={"ml-" + d.id}
        name="ml"
        label={"Acqua delle " + d.time}
        value={v}
        onChange={change}
        unit="ml"
        step={50}
      />
    </div>
  );
}

/**
 * Each drink as a stepper tile, handed to the box as data (PAT-108; his §272: no tall rows;
 * PAT-101's stepper tile): its time quieter before its ml; a tap opens − ml + in place, a change
 * saved after a short pause. The box says when it shuts (`onOpened`).
 */
export function useDrinkSteps(drinks: Water["drinks"], setMl: Water["setMl"]) {
  // what he stepped since the box opened; a drink not stepped shows what the day holds
  const [ml, setMlState] = useState(() => new Map<string, number>());
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const t = timers.current;
    return () => t.forEach(clearTimeout);
  }, []);
  // shut, the band is gone: as when it was a piece of its own, what waits is dropped
  const onOpened = useCallback((open: boolean) => {
    if (open) return;
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    setMlState(new Map());
  }, []);
  const step = (d: Water["drinks"][number], by: number) =>
    setTo(d, (ml.get(d.id) ?? d.ml) + by);
  /** A drink's ml, stepped or typed (W-48): never under 50, saved when the taps pause. */
  const setTo = (d: Water["drinks"][number], to: number) => {
    const { id } = d;
    const n = Math.max(50, Math.round(to));
    setMlState((m) => new Map(m).set(id, n));
    const t = timers.current;
    if (t.has(id)) clearTimeout(t.get(id));
    t.set(
      id,
      setTimeout(() => void setMl(id, n), 700),
    );
  };
  const steps: PlanAction[] = drinks.map((d) => ({
    key: d.id,
    label: "Acqua delle " + d.time,
    step: {
      value: F.num(ml.get(d.id) ?? d.ml, "ml"),
      prefix: d.time,
      minus: "Meno acqua delle " + d.time,
      plus: "Più acqua delle " + d.time,
    },
    onMinus: () => step(d, -50),
    onPlus: () => step(d, 50),
    typed: {
      value: String(ml.get(d.id) ?? d.ml),
      unit: "ml",
      onSet: (n: number) => setTo(d, n),
    },
  }));
  return { steps, onOpened };
}

export function WaterRow({
  water,
  mode = "compact",
  onRail,
  rail = true,
}: {
  water: Water;
  mode?: "compact" | "times";
  onRail?: () => void;
  /** Off at the top of the day (P4, visual.md §5): no time rail there. */
  rail?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { say, toast } = useToast();
  const { busy, steps } = useWaterSteps(water.add, water.remove, say);
  const stepped = useDrinkSteps(water.drinks, water.setMl);
  const drinks =
    water.drinks.length > 0 ? (
      <div className="k-stack g1" aria-label="Bevute">
        {water.drinks.map((d) => (
          <Drink key={d.id} d={d} setMl={water.setMl} />
        ))}
      </div>
    ) : null;
  if (water.grown)
    // The pasto's box (his §272–§276; target §8.4 (2)): one line shut, its value's tile filled to
    // the day's need; open, the same line, the week's glasses grown under it, the voto, each
    // drink, and +250 · +500 in the one actions row (the dock keeps them one tap away shut).
    return (
      <>
        <PlanBox
          entry={water.entry}
          density="row"
          rail={rail}
          mode={mode}
          {...(onRail ? { onRail } : {})}
          // the week's glasses and each drink's stepper, by slot key (PAT-108)
          {...planBox("water", {
            instruments: [{ slot: "week", key: "grown", andamento: water.grown }],
            bands:
              water.drinks.length > 0
                ? [{ slot: "drinks", key: "drinks", steps: stepped.steps }]
                : [],
          })}
          onOpened={stepped.onOpened}
          // while a tap is saved they stay in place, dimmed (Q-403 (a): no «tile fantasma»)
          actions={steps.map((a) => ({
            key: a.label,
            label: a.label,
            aria: a.aria,
            onClick: a.onClick,
            disabled: busy,
          }))}
        />
        {toast}
      </>
    );
  return (
    <>
      <Box
        entry={water.entry}
        mode={mode}
        rail={rail}
        {...(onRail ? { onRail } : {})}
        acts={steps.map((a) => ({ ...a, disabled: busy }))}
        expanded={open}
        onToggle={() => setOpen(!open)}
      >
        {open && drinks}
      </Box>
      {toast}
    </>
  );
}
