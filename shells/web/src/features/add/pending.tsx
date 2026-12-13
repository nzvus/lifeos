"use client";
/**
 * The entry drawn before the server answers (Q-265 (a), PAT-60 «a pick → the voce is on the rail
 * at once»; his W-57: «veloce, istantaneo, senza attese»). A pick puts the thing's own closed box
 * on the rail at its minute; the server's entry takes its place when the page comes back with it;
 * a refusal takes it away. Before it the rail waited for the write and the page's read
 * (618–712 ms locally on his 3 Dec, proposal §12). Kept in the page, read by the add and the rail.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { F, useToast, type BoxEntry } from "@lifeos/kit";

export type PendingEntry = {
  /** Its own key until the server gives the entry's id. */
  tmp: string;
  id?: string;
  day: string;
  /** The spot's minute; null: now on today, no hour on a day gone. */
  minute: number | null;
  /** The entry's closed line; `byHour`: its role (sub) is the hour's (a meal, Q-269 (a)). */
  entry: BoxEntry & { byHour?: boolean };
};

type Store = {
  list: readonly PendingEntry[];
  put: (p: Omit<PendingEntry, "tmp">) => string;
  /** The server's id for it, or null: refused, taken away. */
  settle: (tmp: string, id: string | null) => void;
  drop: (ids: readonly string[]) => void;
  /** The page's toast: a pick's «Annulla» outlives the add that made it («×» shuts the add). */
  say: (text: string, undo?: () => unknown) => void;
  /** The entry whose box opens when the rail draws it (an estimate just made, Q-277 (a)). */
  opened: string | null;
  open: (id: string | null) => void;
};

const Ctx = createContext<Store | null>(null);
let seq = 0;

export function PendingEntries({ children }: { children: ReactNode }) {
  const [list, setList] = useState<readonly PendingEntry[]>([]);
  const put = useCallback((p: Omit<PendingEntry, "tmp">) => {
    const tmp = "pending:" + ++seq;
    setList((l) => [...l, { ...p, tmp }]);
    return tmp;
  }, []);
  const settle = useCallback(
    (tmp: string, id: string | null) =>
      setList((l) =>
        id === null
          ? l.filter((p) => p.tmp !== tmp)
          : l.map((p) => (p.tmp === tmp ? { ...p, id } : p)),
      ),
    [],
  );
  const drop = useCallback(
    (ids: readonly string[]) =>
      setList((l) =>
        l.some((p) => p.id && ids.includes(p.id))
          ? l.filter((p) => !(p.id && ids.includes(p.id)))
          : l,
      ),
    [],
  );
  const { say, toast } = useToast();
  const [opened, open] = useState<string | null>(null);
  const store = useMemo(
    () => ({ list, put, settle, drop, say, opened, open }),
    [list, put, settle, drop, say, opened],
  );
  return (
    <Ctx.Provider value={store}>
      {children}
      {toast}
    </Ctx.Provider>
  );
}

/** The page's pending entries; null outside a page that keeps them (the add then just waits). */
export const usePending = () => useContext(Ctx);

/**
 * The pending entries of a day as the rail's rows: at their minute (none: now, or untimed on a day
 * gone), done up to now and planned later (MOD-15), never one the server's rows already hold.
 * On a day to come (`toCome`) it is planned, with or without a minute, as the server will save
 * it (Q-440 (a)): its rail has its ring from the tap (Q-439 (a), D3).
 */
export function pendingRows(
  list: readonly PendingEntry[],
  day: string,
  now: number | null,
  have: ReadonlySet<string>,
  /** The role of a minute (the meal roles' bounds), for an entry whose role is the hour's. */
  roleAt: (minute: number) => string = () => "",
  toCome = false,
): {
  timed: (BoxEntry & { id: string; status: "done" | "planned"; minute: number })[];
  untimed: (BoxEntry & { id: string; status: "done" | "planned" })[];
} {
  const untimedAs = toCome ? ("planned" as const) : ("done" as const);
  const timed = [];
  const untimed = [];
  for (const p of list) {
    if (p.day !== day || (p.id && have.has(p.id))) continue;
    const id = p.id ?? p.tmp;
    const minute = p.minute ?? now;
    const { byHour, ...entry } = p.entry;
    if (minute === null) untimed.push({ ...entry, id, status: untimedAs });
    else
      timed.push({
        ...entry,
        ...(byHour && roleAt(minute % 1440) ? { sub: roleAt(minute % 1440) } : {}),
        id,
        minute,
        // the rail's time, as the server's row says it
        time: F.time(minute % 1440),
        status:
          toCome || (now !== null && minute > now)
            ? ("planned" as const)
            : ("done" as const),
      });
  }
  return { timed, untimed };
}
