"use client";
/**
 * The day's water inside the timeline (the Main board): one box for every
 * drink, at the last one's time (or now), with +250 and +500 ml as its row
 * actions. One tap logs, and the toast says it with «Annulla», as every «assunzione» does (his
 * 15 Nov: no «Ancora +500?», «trattate tutte allo stesso modo»). Open, each drink is a row with
 * its time and a stepper: the amount is changed there, not only added (his 15 Nov «permetti di
 * poter modificare le quantità messe successivamente»; MOD-11); its time and its removal there
 * too, no page (Q-511 (a), W-42).
 */
import { planBox } from "@/features/box/plan";
import { useWaterHere } from "./water-here";
import type { WaterSay } from "@lifeos/app/day/water";
import { undoOf, type Made } from "@/features/add/things-view";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  ClockPicker,
  F,
  PlanBox,
  useToast,
  type ProgressData,
  type BoxEntry,
  type PlanAction,
} from "@lifeos/kit";

export type Water = {
  /** Its day: the device draws it for this day when the switch is on (`water-here.ts`). */
  day: string;
  /** The box's words, handed to the device's worker so it draws the same box (slice 8). */
  say: WaterSay;
  entry: BoxEntry;
  /** Its value's tile grown when open: the week's glasses (§276); null: the box as before. */
  grown?: ProgressData | null;
  minute: number;
  drinks: { id: string; time: string; ml: number }[];
  /** The server action, bound to the day: the new drink's id and «Annulla» token. */
  add: (ml: 250 | 500) => Promise<Made | null>;
  /** A drink's ml changed; undefined when refused. */
  setMl: (id: string, ml: number) => Promise<number | null | undefined>;
  /** A drink to the trash: its «Annulla» token; null when refused. */
  remove: (id: string) => Promise<{ undo: string | null } | null>;
  /** A drink's time (Q-511 (a)): its «Annulla» token; null when refused. */
  setTime?: (
    id: string,
    minute: number | null,
  ) => Promise<{ undo: string | null } | null>;
  /** «Annulla» of a drink added, its time or its removal (PAT-21, Q-544 (a)). */
  revert: (token: string) => Promise<boolean>;
  /** His hours for a drink's clock, read when it opens (as an entry's, W-133). */
  band?: (id: string, which: "time") => Promise<number[] | null>;
};

/**
 * +250 and +500 ml as two actions (the box's and the dock's): one tap logs, the toast offers
 * «Annulla» (its own short time, the kit's toast).
 */
export function useWaterSteps(
  addMl: Water["add"],
  revert: Water["revert"],
  say: (text: string, undo?: () => unknown) => void,
) {
  const [busy, start] = useTransition();
  const act = (ml: 250 | 500) => ({
    label: "+" + ml,
    aria: "Aggiungi " + ml + " ml",
    onClick: () =>
      start(async () => {
        const made = await addMl(ml).catch(() => null);
        if (made) say("Acqua · " + ml + " ml", undoOf(revert, made));
        else say("Non è stato salvato. Riprova.");
      }),
  });
  return { busy, steps: [act(250), act(500)] };
}

/**
 * Each drink as a stepper tile, handed to the box as data (PAT-108; his §272: no tall rows;
 * PAT-101's stepper tile): its time quieter before its ml; a tap opens − ml + in place, a change
 * saved after a short pause. The box says when it shuts (`onOpened`).
 */
export function useDrinkSteps(
  drinks: Water["drinks"],
  setMl: Water["setMl"],
  water?: Pick<Water, "setTime" | "remove" | "revert" | "band">,
  say?: (text: string, undo?: () => unknown) => void,
) {
  // the drink whose tile is open, and the one whose clock is open (Q-511 (a)): its 🗑 and its time
  const [openId, setOpenId] = useState<string | null>(null);
  const [clockId, setClockId] = useState<string | null>(null);
  const [band, setBand] = useState<number[] | undefined>(undefined);
  const readBand = useRef(water?.band);
  readBand.current = water?.band;
  useEffect(() => {
    setBand(undefined);
    if (!clockId || !readBand.current) return;
    let live = true;
    readBand.current(clockId, "time").then(
      (b) => live && setBand(b ?? undefined),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [clockId]);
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
    setOpenId(null);
    setClockId(null);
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
    onOpen: (o: boolean) => setOpenId((x) => (o ? d.id : x === d.id ? null : x)),
    ...(water?.setTime
      ? {
          prefixSave: (t: string) => retime(d, t, water.setTime!),
          prefixTap: {
            aria: "Ora della bevuta delle " + d.time,
            onClick: () => setClockId((x) => (x === d.id ? null : d.id)),
          },
        }
      : {}),
    ...(clockId === d.id && water?.setTime ? { opened: clockOf(d, water.setTime) } : {}),
  }));
  async function retime(
    d: Water["drinks"][number],
    t: string,
    setTime: NonNullable<Water["setTime"]>,
  ) {
    const minute = Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    const r = await setTime(d.id, minute);
    if (!r) return "Non è stato salvato. Riprova.";
    say?.("Acqua alle " + t, water && undoOf(water.revert, r));
    return null;
  }
  // the entry's own clock (PAT-101's «ora»), without «Senza orario»: a drink keeps its time
  function clockOf(d: Water["drinks"][number], setTime: NonNullable<Water["setTime"]>) {
    const at = /^\d\d:\d\d$/.test(d.time) ? d.time : null;
    return (
      <ClockPicker
        key={d.id}
        value={at}
        band={band}
        onSave={(t) => {
          setClockId(null);
          if (t === at) return;
          void retime(d, t, setTime).then((why) => why && say?.(why));
        }}
        onCancel={() => setClockId(null)}
      />
    );
  }
  // the open drink's 🗑 at the actions row's end (PAT-101; Q-511 (a)), «Annulla» in the toast
  const open = drinks.find((d) => d.id === (clockId ?? openId));
  const bin: PlanAction[] =
    open && water && say
      ? [
          {
            key: "drink-bin",
            label: "Elimina la bevuta delle " + open.time,
            danger: "delete",
            keepsStep: true,
            onClick: () => {
              setOpenId(null);
              setClockId(null);
              void water.remove(open.id).then(
                (r) =>
                  r
                    ? say(
                        "Acqua delle " + open.time + " eliminata",
                        undoOf(water.revert, r),
                      )
                    : say("Non è stato salvato. Riprova."),
                () => say("Non è stato salvato. Riprova."),
              );
            },
          },
        ]
      : [];
  return { steps, onOpened, bin };
}

export function WaterRow({
  water: fromServer,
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
  // the device's box and writes when it holds his data (acqua-local slice 8), else the page's
  const here = useWaterHere(fromServer.day, fromServer.say);
  const water: Water = here ? { ...fromServer, ...here.view, ...here.acts } : fromServer;
  const { say, toast } = useToast();
  const { busy, steps } = useWaterSteps(water.add, water.revert, say);
  const stepped = useDrinkSteps(water.drinks, water.setMl, water, say);
  // The meal's box (his §272–§276; target §8.4 (2)): one line shut, its value's tile filled to
  // the day's need; open, the same line, the week's glasses grown under it (with a need), the
  // score, each drink, and +250 · +500 in the one actions row (the dock keeps them one tap away
  // shut). A drink opened: its time opens the entry's clock, its 🗑 ends the row (Q-511 (a)).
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
          instruments: water.grown
            ? [{ slot: "week", key: "grown", andamento: water.grown }]
            : [],
          bands:
            water.drinks.length > 0
              ? [{ slot: "drinks", key: "drinks", steps: stepped.steps }]
              : [],
        })}
        onOpened={stepped.onOpened}
        // while a tap is saved they stay in place, dimmed (Q-403 (a): no «tile fantasma»)
        actions={[
          ...steps.map((a) => ({
            key: a.label,
            label: a.label,
            aria: a.aria,
            onClick: a.onClick,
            disabled: busy,
          })),
          ...stepped.bin,
        ]}
      />
      {toast}
    </>
  );
}
