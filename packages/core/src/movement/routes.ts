/**
 * core/movement/routes.ts — routes and trips (dossiers/movement.md, slice 1;
 * the agent's decisions while the developer was away: distances typed, no
 * routing service yet). A route is a catalog item (`route`) with its mode,
 * km, usual minutes, metres on foot and an optional Maps link; a trip is an
 * entry of kind `trip` «of» its route, with its own start and end and the
 * route's values copied (a snapshot, ADR-0007). Owned by the owner.
 */
import { and, eq, isNull } from "drizzle-orm";
import { itemValues } from "../catalog/item-values";
import type { Db } from "../db/db";
import { catalogItems, catalogValues, entries, entryValues } from "../db/schema";
import { instantAt, localParts, type DayClock, type IsoDate } from "../engines/time";
import type { Life } from "../catalog/disused";
import { lifeFrom, readItemUses } from "../catalog/uses";
import { ownedBy, type Owner } from "../identity/owner";
import * as z from "zod";
import { time } from "../entries/inputs";
import { ROUTE_MODES } from "../kinds/object-types";
import { isoDay } from "../kinds/recurrence";
import { call, defineVerb } from "../verbs/door";
import type { Change } from "../verbs/writer";
import { isMapsUrl } from "./maps";

export type Mode = (typeof ROUTE_MODES)[number];

type Route = {
  id: string;
  name: string;
  mode: Mode;
  distanceKm: number | null;
  durationMin: number | null;
  walkingM: number | null;
  mapsUrl: string | null;
  /** Trips along it in the last 90 days. */
  uses: number;
  /** Its life in his log — its tragitti ever, the newest's day, the day it was made (MOD-20). */
  life: Life;
};

type RouteInput = {
  name: string;
  mode: string;
  distanceKm: string;
  durationMin: string;
  walkingM: string;
  mapsUrl: string;
};

export type RouteError =
  "name" | "mode" | "distanceKm" | "durationMin" | "walkingM" | "mapsUrl";

const num = (s: string) => {
  const t = s.trim().replace(",", ".");
  return t === "" ? null : /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN;
};

/** Pure: the typed route checked; a Maps link only from Google Maps. */
export function checkRoute(
  i: RouteInput,
):
  | { ok: true; route: Omit<Route, "id" | "uses" | "life"> }
  | { ok: false; errors: RouteError[] } {
  const errors: RouteError[] = [];
  const name = i.name.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) errors.push("name");
  const mode = (ROUTE_MODES as readonly string[]).includes(i.mode)
    ? (i.mode as Mode)
    : null;
  if (!mode) errors.push("mode");
  const km = num(i.distanceKm);
  if (Number.isNaN(km) || (km !== null && km > 1000)) errors.push("distanceKm");
  const min = num(i.durationMin);
  if (Number.isNaN(min) || (min !== null && min > 1440)) errors.push("durationMin");
  const walk = num(i.walkingM);
  if (Number.isNaN(walk) || (walk !== null && walk > 100000)) errors.push("walkingM");
  const url = i.mapsUrl.trim();
  if (url && !isMapsUrl(url)) errors.push("mapsUrl");
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    route: {
      name,
      mode: mode!,
      distanceKm: km,
      durationMin: min,
      // On foot, the whole route is walked unless said otherwise.
      walkingM:
        walk ?? ((mode === "walk" || mode === "run") && km !== null ? km * 1000 : null),
      mapsUrl: url || null,
    },
  };
}

/**
 * A new route, its values as catalog values (a verb through the door, PAT-24); its id, or
 * «taken» when a live route has the name (the catalog's unique name: nothing written). Takes
 * the id it is given (ADR-0070).
 */
export const createRouteVerb = defineVerb({
  name: "createRoute",
  input: z.object({
    name: z.string(),
    mode: z.enum(ROUTE_MODES),
    distanceKm: z.number().nullable(),
    durationMin: z.number().nullable(),
    walkingM: z.number().nullable(),
    mapsUrl: z.string().nullable(),
  }),
  write: async (w, r, given) => {
    const [row] = await w.add(
      catalogItems,
      [{ ...(given ? { id: given } : {}), catalog: "route", name: r.name }],
      { orNothing: true },
    );
    if (!row) return "taken" as const;
    const vals: { field: string; num?: string; text?: string }[] = [
      { field: "mode", text: r.mode },
    ];
    if (r.distanceKm !== null)
      vals.push({ field: "distanceKm", num: String(r.distanceKm) });
    if (r.durationMin !== null)
      vals.push({ field: "durationMin", num: String(r.durationMin) });
    if (r.walkingM !== null)
      vals.push({ field: "walkingM", num: String(Math.round(r.walkingM)) });
    if (r.mapsUrl) vals.push({ field: "mapsUrl", text: r.mapsUrl });
    await w.add(
      catalogValues,
      vals.map((v) => ({
        itemId: row.id,
        field: v.field,
        num: v.num ?? null,
        text: v.text ?? null,
      })),
    );
    return row.id;
  },
});

export function createRoute(
  db: Db,
  owner: Owner,
  r: Omit<Route, "id" | "uses" | "life">,
  /** Its id, when the caller has one (ADR-0070). */
  id?: string,
): Promise<string | "taken"> {
  const { name, mode, distanceKm, durationMin, walkingM, mapsUrl } = r;
  const route = { name, mode, distanceKm, durationMin, walkingM, mapsUrl };
  return call(db, owner, createRouteVerb, route, undefined, id);
}

/** The owner's live routes, most used in the last 90 days first. */
export async function readRoutes(
  db: Db,
  owner: Owner,
  since: IsoDate,
  /** Given, each life says the days of the preferito's window too (a list's reader). */
  today?: IsoDate,
): Promise<Route[]> {
  const items = await db
    .select({
      id: catalogItems.id,
      name: catalogItems.name,
      createdAt: catalogItems.createdAt,
    })
    .from(catalogItems)
    .where(
      and(
        ownedBy(catalogItems, owner),
        eq(catalogItems.catalog, "route"),
        isNull(catalogItems.deletedAt),
        isNull(catalogItems.archivedAt),
      ),
    );
  if (items.length === 0) return [];
  const ids = items.map((i) => i.id);
  const [vals, uses] = await Promise.all([
    itemValues(db, owner, ids),
    // the tragitti from `since`, planned too as before; its whole life on the same read
    // (MOD-20 «disusato»)
    readItemUses(db, owner, "trip", ids, since, {
      done: false,
      ...(today ? { today } : {}),
    }),
  ]);
  const v = (id: string, f: string) => vals.find((x) => x.itemId === id && x.field === f);
  const n = (id: string, f: string) => {
    const x = v(id, f)?.num;
    return x == null ? null : Number(x);
  };
  const used = new Map(uses.map((u) => [u.itemId, u]));
  return items
    .map((i) => ({
      id: i.id,
      name: i.name,
      mode: ((v(i.id, "mode")?.text as Mode | undefined) ?? "mixed") as Mode,
      distanceKm: n(i.id, "distanceKm"),
      durationMin: n(i.id, "durationMin"),
      walkingM: n(i.id, "walkingM"),
      mapsUrl: v(i.id, "mapsUrl")?.text ?? null,
      uses: used.get(i.id)?.uses ?? 0,
      life: lifeFrom(used.get(i.id), i.createdAt),
    }))
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, "it"));
}

/**
 * Pure: when a trip logged with one tap ends (ACT-18 «on the rail at its hour»; BD-43: a
 * span). Asked at a minute of the day (an empty time of the rail): it starts there and lasts
 * its minutes. Else it ends now; on a day to come, at this same hour of it. On a day gone nobody
 * said when: null, no hour is made up (PRD-22).
 */
export function tripEnd(o: {
  day: IsoDate;
  today: IsoDate;
  at: number | null;
  minutes: number;
  now: Date;
  clock: DayClock;
}): Date | null {
  if (o.at !== null)
    return new Date(instantAt(o.day, o.at, o.clock).getTime() + o.minutes * 60_000);
  if (o.day === o.today) return o.now;
  if (o.day < o.today) return null;
  return instantAt(o.day, localParts(o.now, o.clock.timeZone).minute, o.clock);
}

/**
 * Logs a trip along a route, ending at `end` and lasting `minutes` (`end` null: with no hour, and so
 * no length), the route's values copied (a snapshot, ADR-0007); its id. A verb through the door
 * (PAT-24): its start is worked out from `end`, so a command replays the same rows.
 */
export const logTripVerb = defineVerb({
  name: "logTrip",
  input: z.object({
    route: z.object({
      id: z.string(),
      mode: z.enum(ROUTE_MODES),
      distanceKm: z.number().nullable(),
      walkingM: z.number().nullable(),
    }),
    day: isoDay,
    end: time.nullable(),
    minutes: z.number(),
    status: z.enum(["done", "planned"]),
  }),
  write: async (w, { route, day, end, minutes, status }, given) => {
    const [row] = await w.add(entries, [
      {
        ...(given ? { id: given } : {}),
        kind: "trip",
        day,
        status,
        startAt: end && new Date(end.getTime() - minutes * 60_000),
        endAt: end,
        itemId: route.id,
        source: "typed",
      },
    ]);
    const vals: { field: string; num?: string; text?: string }[] = [
      { field: "mode", text: route.mode },
    ];
    if (route.distanceKm !== null)
      vals.push({ field: "distanceKm", num: String(route.distanceKm) });
    if (route.walkingM !== null)
      vals.push({ field: "walkingM", num: String(route.walkingM) });
    await w.add(
      entryValues,
      vals.map((x) => ({
        entryId: row!.id,
        field: x.field,
        num: x.num ?? null,
        text: x.text ?? null,
      })),
    );
    return row!.id;
  },
});

export function logTrip(
  db: Db,
  owner: Owner,
  route: Route,
  day: IsoDate,
  end: Date | null,
  minutes: number,
  /** Planned on a day to come (Q-440 (a)). */
  status: "done" | "planned" = "done",
  /** The rows it wrote are added here (`call`'s `into`). */
  into?: Change[],
  /** Its id, when the caller has one (ADR-0070). */
  given?: string,
): Promise<string> {
  const { id, mode, distanceKm, walkingM } = route;
  return call(
    db,
    owner,
    logTripVerb,
    {
      route: { id, mode, distanceKm, walkingM },
      day,
      end,
      minutes,
      status,
    },
    into,
    given,
  );
}
