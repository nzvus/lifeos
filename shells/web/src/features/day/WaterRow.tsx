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
import { repeat as REPEAT } from "@/i18n/repeat";
import { undoOf, type Made, type Tap } from "@/features/add/things-view";
import { askField } from "./day-toast";
import { addOnce } from "@/features/add/one-add";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import {
  ClockPicker,
  F,
  PlanBox,
  useWaits,
  type ProgressData,
  type BoxEntry,
  type PlanAction,
} from "@lifeos/kit";

export type Water = {
  /** Its day: the device draws it for this day when the switch is on (`water-here.ts`). */
  day: string;
  /** The day was today when the page was drawn (`Tap`). */
  drawnToday?: boolean;
  /** The box's words, handed to the device's worker so it draws the same box (slice 8). */
  say: WaterSay;
  entry: BoxEntry;
  /** Its value's tile grown when open: the week's glasses (§276); null: the box as before. */
  grown?: ProgressData | null;
  minute: number;
  drinks: { id: string; time: string; ml: number }[];
  /** The server action, bound to the day: the new drink's id and «Annulla» token. */
  add: (ml: 250 | 500, tap?: Tap) => Promise<Made | null>;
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

const FAILED = "Non è stato salvato. Riprova.";
/** A drink's stepped ml is saved when the taps pause this long. */
const PAUSE_MS = 700;

/**
 * +250 and +500 ml as two actions (the box's and the dock's): one tap logs, the toast offers
 * «Annulla» (its own short time, the kit's toast).
 */
function useWaterSteps(
  { add: addMl, revert, day, drawnToday = false }: Water,
  say: (text: string, undo?: () => unknown) => void,
) {
  const [busy, start] = useTransition();
  const act = (ml: 250 | 500) => ({
    label: "+" + ml,
    aria: "Aggiungi " + ml + " ml",
    onClick: () =>
      start(async () => {
        const why = await askField(
          () => addOnce(["water", day, ml], (id) => addMl(ml, { id, drawnToday })),
          (made) => say("Acqua · " + ml + " ml", undoOf(revert, made)),
        );
        if (why) say(why);
      }),
  });
  return { busy, steps: [act(250), act(500)] };
}

/**
 * Each drink as a stepper tile, handed to the box as data (PAT-108; his §272: no tall rows;
 * PAT-101's stepper tile): its time quieter before its ml; a tap opens − ml + in place, a change
 * saved after a short pause, or at once when its box is shut or the page left (`useWaits`). The
 * box says when it shuts (`onOpened`).
 */
function useDrinkSteps(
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
  // each drink's ml last sent; answered, the day holds it
  const sent = useRef(new Map<string, { n: number; answered: boolean }>());
  const waiting = useWaits<number>((n, id) => {
    const mine = { n, answered: false };
    sent.current.set(id, mine);
    let why = FAILED;
    void setMl(id, n)
      .catch(() => void (why = REPEAT.unanswered))
      .then((was) => {
        mine.answered = true;
        if (was !== undefined || sent.current.get(id) !== mine) return;
        sent.current.delete(id);
        // a newer one still waits: its own answer speaks for the drink
        if (waiting.has(id)) return;
        setMlState((m) => new Map([...m].filter(([k]) => k !== id)));
        say?.(why);
      });
  }, PAUSE_MS);
  const onOpened = useCallback(
    (open: boolean) => {
      if (open) {
        // opened again it shows what the day holds, but for a save still on its way
        const s = sent.current;
        s.forEach((x, id) => x.answered && s.delete(id));
        setMlState((m) => new Map([...m].filter(([id]) => s.has(id))));
        return;
      }
      setOpenId(null);
      setClockId(null);
      waiting.flush();
    },
    [waiting],
  );
  const step = (d: Water["drinks"][number], by: number) =>
    setTo(d, (ml.get(d.id) ?? d.ml) + by);
  /** A drink's ml, stepped or typed (W-48): never under 50; the one it already has writes nothing. */
  const setTo = (d: Water["drinks"][number], to: number) => {
    const { id } = d;
    const n = Math.max(50, Math.round(to));
    setMlState((m) => new Map(m).set(id, n));
    if (n === (sent.current.get(id)?.n ?? d.ml)) waiting.drop(id);
    else waiting.keep(n, id);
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
      // typed, it is whole: no other tap to wait for
      onSet: (n: number) => {
        setTo(d, n);
        waiting.flush(d.id);
      },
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
    waiting.flush(d.id);
    return askField(
      () => setTime(d.id, minute),
      (r) => say?.("Acqua alle " + t, water && undoOf(water.revert, r)),
    );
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
              // first its ml, so «Annulla» gives back the drink as it was seen
              waiting.flush(open.id);
              void askField(
                () => water.remove(open.id),
                (r) =>
                  say("Acqua delle " + open.time + " eliminata", undoOf(water.revert, r)),
              ).then((why) => why && say(why));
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
  say,
}: {
  water: Water;
  mode?: "compact" | "times";
  onRail?: () => void;
  /** Off at the top of the day (P4, visual.md §5): no time rail there. */
  rail?: boolean;
  /** The day's toast: a drink's new hour moves this row, which would take its own with it. */
  say: (text: string, undo?: () => unknown) => void;
}) {
  // the device's box and writes when it holds his data (acqua-local slice 8), else the page's
  const here = useWaterHere(fromServer.day, fromServer.say);
  const water: Water = here ? { ...fromServer, ...here.view, ...here.acts } : fromServer;
  const { busy, steps } = useWaterSteps(water, say);
  const stepped = useDrinkSteps(water.drinks, water.setMl, water, say);
  // The meal's box (his §272–§276; target §8.4 (2)): one line shut, its value's tile filled to
  // the day's need; open, the same line, the week's glasses grown under it (with a need), the
  // score, each drink, and +250 · +500 in the one actions row (the dock keeps them one tap away
  // shut). A drink opened: its time opens the entry's clock, its 🗑 ends the row (Q-511 (a)).
  return (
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
  );
}
