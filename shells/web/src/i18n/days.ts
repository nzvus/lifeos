/**
 * The days of a thing in its box (W-219): its keys and what their toasts say, apart since they come
 * late with it. What repeats is said by `repeat.ts`; «Togli», «Inizia», «Riprendi» by their own.
 */
import { F } from "@lifeos/kit";

/** «lunedì 21 dicembre». */
const dated = (day: string) => F.day(day) + " " + F.month(day);
const at = (minute: number | null) => (minute === null ? "" : " alle " + F.time(minute));

export const days = {
  /** Put on the day, still to do: its usual hour is in the key. */
  put: (minute: number | null) => "Prevedi" + at(minute),
  /** One is planned there already. */
  another: (minute: number | null) => "Prevedi un’altra volta" + at(minute),
  /** Ticked, or put on a day gone. */
  done: "Segna fatto",
  hour: "Cambia ora",
  /** An hour chosen and not saved: the key says it, and saves it. */
  hourTo: (minute: number) => "Sposta" + at(minute),
  toDay: "Vai al giorno",
  /** The same on its key, beside a day that says which. */
  go: "Vai",
  running: "in corso",
  /** A step of a ciclo: moved from there. */
  cycle: "dal ciclo",
  /** How much of it, how long it takes. */
  much: "Quantità",
  lasts: "Durata",
  inside: (name: string) => "in " + name,
  did: {
    put: (title: string, day: string, minute: number | null) =>
      `«${title}» previsto ${dated(day)}${at(minute)}`,
    done: (title: string, day: string) => `«${title}» fatto ${dated(day)}`,
    hour: (title: string, day: string, minute: number) =>
      `«${title}» spostato${at(minute)}, ${dated(day)}`,
    made: (title: string, days: string, at: string) => `«${title}» ${days} ${at}`,
    /** After «non si ripete più»: one planned by hand is still there. */
    stays: (day: string) => "; resta previsto " + dated(day),
    /** From the first day it falls on. */
    from: (day: string) => ", da " + dated(day),
  },
  refused: {
    changed: "Quel giorno è cambiato: non ho scritto niente.",
    gone: "Non c’è più.",
    running: "È in corso: si cambia in palestra.",
    repeats: "Si ripete già.",
    cannot: "Non riuscito.",
  },
};
