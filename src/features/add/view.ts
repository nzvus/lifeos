/**
 * features/add/view.ts — what adding offers for a day, as plain data (capture.md §5; PAT-10):
 * read on the server (`aggiungi/add-data.ts`), drawn by the old Aggiungi page and, on open, by
 * the add tile in place on Oggi (Q-58 (a)). Types only.
 */
import type { BoxEntry } from "@lifeos/kit";
import type { AddAct } from "./rank";
import type { AddTarget } from "./search";

/** A door: a kind or a new object, opened by its address. */
export type AddDoor = { key: string; href: string; entry: BoxEntry };

export type AddView = {
  day: string;
  isToday: boolean;
  /** The time the hint says: a past empty time («prima») or one to come («previsto»). */
  when: "previsto" | "prima" | null;
  /** The minute the rows are ranked for (0–1439). */
  minute: number;
  /** «oggi», «mar 25 nov · Cibo». */
  meta: string;
  targets: AddTarget[];
  ranked: { key: string; entry: BoxEntry; act: AddAct }[];
  groups: { name: string; rows: AddDoor[] }[];
  /** How many doors «Tutti i tipi» holds. */
  doors: number;
  /** «Nuovo ingrediente · esercizio · tracker», for what the search does not find. */
  make: AddDoor[];
};

/** The one-tap rows' server actions, passed by the page (a feature never imports `app/`). */
export type AddActs = {
  view: (asked: {
    giorno?: string;
    stato?: string;
    area?: string;
    ora?: string;
  }) => Promise<AddView>;
  tick: (id: string, day: string, today: boolean) => Promise<void>;
  water: (day: string, ml: 250 | 500, today: boolean) => Promise<void>;
  gym: (routineId: string) => Promise<void>;
};
