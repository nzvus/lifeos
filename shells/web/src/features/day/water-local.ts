/**
 * Oggi's water box drawn from the device (DT-60, FD-73, PAT-99, PAT-21; change
 * `2026-12-18-acqua-local`, slice 8, Q-588 (a)), used by `water-here.ts` only when this
 * browser's worker runs (the switch, Q-585 (a)).
 *
 * - **The box:** drawn by the worker from its own rows with the server's `waterView` and the
 *   words the server's page handed over (`asks.ts`), so both draw the same box; asked again on
 *   each `synced` word of the worker (a write made elsewhere came in).
 * - **Its writes** (+250, +500, a drink's ml, time, removal, «Annulla»; «Decided here» 1): asked
 *   of the worker, each answer drawn at once with the box it carries — the box first; the day's
 *   voto and the week's strip come from the server's page, refreshed once the device's outbox is
 *   empty after a write (`watch`'s `refresh`; Q-588 (a)).
 * - A drink not yet on the server is drawn like any other («Decided here» 4).
 * Framework-free and small: the page's own script carries it (the worker holds the rest).
 */
import type { Made, Tap } from "@/features/add/things-view";
import type { AskBody as Body } from "@lifeos/app/device/asks";
import { ask, heard, isShut, localLevel, standsAside } from "@lifeos/app/device/start";
import { DEVICE_TOKEN } from "@lifeos/app/device/token";
import type { WaterSay, WaterView } from "@lifeos/app/day/water";

const views = new Map<string, WaterView>();
const ears = new Set<() => void>();
const watched = new Map<string, { n: number; say: WaterSay }>();
const refreshers = new Set<() => void>();
const writers = new Set<() => void>();
/** A write made since the server's page was last refreshed. */
let dirty = false;

/** Shut, or at the level «oggi» its sync refused: the box is the server's, as the whole day. */
const aside = () => isShut() || (localLevel() === "oggi" && standsAside());

/** An ask for the day; the box it carries drawn; its value, or `not` when the device did not take it. */
async function write(
  day: string,
  body: Body,
  not: () => null = () => null,
): Promise<unknown> {
  const say = watched.get(day)?.say;
  if (!say || aside()) return not();
  const a = await ask({ ...body, day, now: new Date().toISOString(), say });
  if (!("view" in a)) return not();
  views.set(day, a.view);
  ears.forEach((ear) => ear());
  if (body.do !== "read") {
    dirty = true;
    writers.forEach((ear) => ear());
  }
  return a.value;
}

heard((m) => {
  // the worker ended (`start.ts`), or stands aside: the server's box and actions from now on
  if (
    "failed" in m ||
    "off" in m ||
    ("state" in m && m.state.at === "stopped" && aside())
  ) {
    views.clear();
    ears.forEach((ear) => ear());
    return;
  }
  if (!("state" in m) || m.state.at !== "synced") return;
  watched.forEach((_, day) => void write(day, { do: "read" }));
  if (dirty && m.state.outbox === 0) {
    dirty = false;
    // one refresh, whoever watches (the box and the dock)
    [...refreshers][0]?.();
  }
});

/** Told after each write the device made: a page the device draws is drawn again (W-237 A2). */
export const waterWrote = (ear: () => void) => {
  writers.add(ear);
  return () => void writers.delete(ear);
};

export const subscribe = (ear: () => void) => {
  ears.add(ear);
  return () => void ears.delete(ear);
};

/** The device's box for the day; null until the device answered for it. */
export const viewOf = (day: string): WaterView | null => views.get(day) ?? null;

/**
 * The day watched by a piece on screen, with the box's words (asked now and after each sync);
 * `refresh` reloads the server's page after a write reached it. Answers its end.
 */
export function watch(day: string, say: WaterSay, refresh: () => void): () => void {
  watched.set(day, { n: (watched.get(day)?.n ?? 0) + 1, say });
  refreshers.add(refresh);
  void write(day, { do: "read" });
  return () => {
    const n = (watched.get(day)?.n ?? 1) - 1;
    if (n > 0) watched.set(day, { n, say });
    else watched.delete(day);
    refreshers.delete(refresh);
  };
}

function actsOf(day: string) {
  return {
    add: (ml: 250 | 500, tap?: Tap) =>
      write(
        day,
        {
          do: "add",
          ml,
          ...(tap?.id ? { id: tap.id } : {}),
          ...(tap?.drawnToday ? { drawnToday: true } : {}),
        },
        // no answer: tapped again it goes with the same id, stored once (`one-add.ts`)
        () => {
          throw new Error("not saved on the device");
        },
      ) as Promise<Made | null>,
    setMl: async (id: string, ml: number) =>
      // not taken: «refused», as the server's action answers it
      ((await write(day, { do: "setMl", id, ml })) ?? undefined) as
        number | null | undefined,
    remove: (id: string) =>
      write(day, { do: "remove", id }) as Promise<{ undo: string | null } | null>,
    setTime: (id: string, minute: number | null) =>
      write(day, { do: "setTime", id, minute }) as Promise<{
        undo: string | null;
      } | null>,
    /** «Annulla» of a device's write; a server's token is not the device's (false). */
    revert: async (token: string) =>
      token.startsWith(DEVICE_TOKEN) &&
      (await write(day, { do: "revert", token })) === true,
  };
}

const made = new Map<string, ReturnType<typeof actsOf>>();
/** The writes of the day's box, the same functions each time (a stable prop). */
export function acts(day: string) {
  let a = made.get(day);
  if (!a) made.set(day, (a = actsOf(day)));
  return a;
}
