/**
 * What adding offers for a day (capture.md §5; PAT-10, PAT-100): the targets of the one search
 * (the kinds he can enter, his foods, saved meals and schede), the ranked rows for the hour and
 * «Tutti i tipi» grouped by family. Read by the old Aggiungi page and, on open, by the add tile
 * in place on Oggi (Q-58 (a), his 27 Nov: «odio il tasto +… sempre tutto in place»). In place,
 * the day's previsti and the schede are not offered again: Oggi already shows them (no repeats).
 */
import "server-only";
import { F, type BoxEntry } from "@lifeos/kit";
import type { Db } from "@/core/db/db";
import { loadDays } from "@/core/day";
import { addDays, localParts } from "@/core/engines/time";
import { readCatalogNames } from "@/core/catalog/names";
import { readUsualMeals, usualAt } from "@/core/food/usual";
import type { Owner } from "@/core/identity/owner";
import { readRoutes } from "@/core/movement/routes";
import { readExercises, readRoutines } from "@/core/training";
import { MODE_WORDS } from "@/features/movement-words";
import { kindRows } from "@/features/day/entry-form";
import { isRunning, present } from "@/features/day/present";
import {
  groupKinds,
  nearNow,
  rankAdd,
  type AddAct,
  type AddCandidate,
} from "@/features/add/rank";
import type { AddDoor, AddView } from "@/features/add/view";
import type { AddTarget } from "@/features/add/search";
import { catalogType } from "@/core/kinds";
import { addContext } from "./kinds";
import { AREA_HREF, AREA_NAME, areaOfFam, isDomainArea } from "@/features/places";

/** How many recent meals adding offers to register again, from the last three days. */
const RECENT = 4;
const HM = /^(\d{1,2}):(\d{2})$/;

export type AddAsked = {
  giorno?: string | string[] | undefined;
  stato?: string | string[] | undefined;
  area?: string | string[] | undefined;
  /** «13:30»: the hour the rows are ranked for (an empty time of the rail); now by default. */
  ora?: string | string[] | undefined;
};

export async function readAdd(
  db: Db,
  owner: Owner,
  asked: AddAsked,
  inPlace = false,
): Promise<AddView & { back: string }> {
  const { kinds, away, day, today, clock, roleBounds, timing } = await addContext(
    db,
    owner,
    asked.giorno,
  );
  // No «Adesso · Previsto · Prima» any more (MOD-15 as amended, his 20 Nov): the time typed in
  // the form says done or planned. A gap of the day may still pass `&stato=` as a hint for the
  // form's default time.
  const when = asked.stato === "previsto" || asked.stato === "prima" ? asked.stato : null;
  const st = when ? "&stato=" + when : "";
  // The last seven days, newest first, from one set of queries: today's planned
  // items, the kinds logged lately and the last meals feed the ranked rows.
  const days = (
    await loadDays(db, owner, addDays(today, -6), today, { clock, roleBounds, timing })
  ).reverse();
  const recent = days
    .slice(0, 3)
    .flatMap((d) =>
      [...d.timed]
        .reverse()
        .concat(d.untimed)
        .filter(
          (i) =>
            (i.kind.key === "meal" || i.kind.key === "intake") &&
            i.status === "done" &&
            i.lines.length > 0,
        ),
    )
    .slice(0, RECENT);
  const area =
    typeof asked.area === "string" && isDomainArea(asked.area) ? asked.area : null;
  const home = area ? AREA_HREF[area] : "/oggi";
  const back = day === today ? home : home + "/" + day;
  const isToday = day === today;
  // The hour ranked for: the empty time's, else now.
  const hm = typeof asked.ora === "string" ? HM.exec(asked.ora) : null;
  const now = hm
    ? (Number(hm[1]) * 60 + Number(hm[2])) % 1440
    : localParts(new Date(), clock.timeZone).minute;
  const ora = hm ? "&ora=" + F.time(now) : "";
  // Today only: what is usual around that hour, and the routines to start now.
  const [usual, routines] =
    isToday || hm
      ? await Promise.all([
          readUsualMeals(db, owner, addDays(today, -28), addDays(today, -1), clock).then(
            (m) => usualAt(m, now),
          ),
          isToday && !inPlace
            ? readExercises(db, owner).then((x) => readRoutines(db, owner, today, x))
            : [],
        ])
      : [[], []];
  // One «Sonno» for the night and the nap: a short sleep by day is saved as a nap.
  const rows = kindRows(
    kinds.filter((k) => k.key !== "nap"),
    (k) => `/aggiungi/${k}?giorno=${day}${st}${ora}`,
  );
  const meal = `/aggiungi/pasto?giorno=${day}${st}${ora}`;
  // A door written by hand obeys the registry too: none for a kind put away (Q-85 (a), MOD-02).
  const here = (x: { of?: Record<string, string> }) => !away.has(x.of?.["kind"] ?? "");
  const typed: AddTarget[] = [
    {
      key: "k:meal",
      title: "Pasto",
      sub: "tipo",
      fam: "food",
      of: { kind: "meal" },
      href: meal,
    },
    {
      key: "k:session",
      title: "Sessione",
      sub: "tipo",
      fam: "train",
      of: { kind: "session" },
      href: "/palestra",
    },
    {
      key: "k:activity",
      title: "Attività fatta",
      sub: "corsa, bici, cardio",
      fam: "train",
      of: { kind: "session", pattern: "run" },
      href: `/aggiungi/attivita?giorno=${day}`,
    },
    {
      key: "k:movement",
      title: "Spesa",
      sub: "tipo",
      fam: "money",
      of: { kind: "movement" },
      href: `/aggiungi/spesa?giorno=${day}`,
    },
  ];
  // His percorsi (ACT-18, BD-43): a tap logs the tragitto in place — ending now, or starting at
  // the empty time the panel was opened on. No page (Q-94 (a), W-16).
  const routes = away.has("trip") ? [] : await readRoutes(db, owner, addDays(today, -90));
  const tripAct = (routeId: string): AddAct => ({
    type: "along",
    routeId,
    ...(hm ? { at: now } : {}),
  });
  const targets: AddTarget[] = typed.filter(here).concat(
    rows.map((r) => ({
      key: "k:" + r.key,
      title: r.entry.title,
      sub: "tipo",
      fam: r.entry.fam ?? "",
      ...(r.entry.of ? { of: r.entry.of } : {}),
      href: r.href,
    })),
  );
  // the old Aggiungi page's search only opens doors: there a percorso is a row of «Tutti i tipi»
  if (inPlace)
    targets.push(
      ...routes.map((r) => ({
        key: "p:" + r.id,
        title: r.name,
        sub: "percorso",
        fam: "train",
        of: { kind: "trip" },
        act: tripAct(r.id),
      })),
    );
  targets.push(
    ...(await readCatalogNames(db, owner)).map((c) =>
      c.catalog === "food"
        ? {
            key: c.id,
            title: c.name,
            sub: "cibo",
            fam: "food",
            href: meal + "&cibo=" + c.id,
          }
        : c.catalog === "recipe"
          ? {
              key: c.id,
              title: c.name,
              sub: "pasto salvato",
              fam: "food",
              of: { kind: "meal" },
              href: meal + "&pasto=" + c.id,
            }
          : {
              key: c.id,
              title: c.name,
              sub: "allenamento",
              fam: "train",
              of: { kind: "session" },
              href: "/palestra",
            },
    ),
  );
  // The ranking (capture.md §5): planned today and not done, usual now, routines, kinds of the
  // week, last meals.
  const oneTap = when === null;
  const thisDay = days.find((d) => d.day === day);
  const kindEntry = new Map(rows.map((r) => [r.key, r]));
  const planned: AddCandidate[] = (
    thisDay && !inPlace ? [...thisDay.timed, ...thisDay.untimed] : []
  )
    .filter((i) => i.status === "planned" && i.kind.key !== "water" && !isRunning(i))
    .map((i) => {
      const { href: _h, hrefLabel: _l, ...entry } = present(i);
      const act: AddAct =
        i.kind.key === "session"
          ? { type: "open", href: "/corpo/sessione/" + i.id }
          : oneTap
            ? { type: "done", id: i.id }
            : { type: "open", href: "/voce/" + i.id };
      return {
        key: "e:" + i.id,
        entry: {
          ...entry,
          meta: [
            i.minute !== null ? "previsto alle " + F.time(i.minute) : "previsto",
            entry.meta,
          ]
            .filter(Boolean)
            .join(" · "),
          value: act.type === "done" ? "Fatto" : "",
          planned: false,
        },
        act,
        reason: "planned" as const,
        weight: nearNow(i.minute, now),
      };
    });
  const usualRows: AddCandidate[] = usual.map((u) => ({
    key: "u:" + u.label,
    entry: {
      fam: "food",
      of: { kind: "meal" },
      title: u.label,
      meta: inPlace ? u.days + " su 28 giorni" : u.days + " giorni su 28 a quest’ora",
      value: "+",
    },
    act: {
      type: "open",
      href: `/aggiungi/pasto?giorno=${day}&da=${u.lastId}${st}${ora}`,
    },
    reason: "usual",
    weight: u.days,
  }));
  const routineRows: AddCandidate[] = routines.slice(0, 2).map((r) => ({
    key: "r:" + r.id,
    entry: {
      fam: "train",
      of: { kind: "session" },
      title: r.name,
      meta:
        F.plural(r.exercises.length, "esercizio", "esercizi") +
        (r.uses ? " · " + r.uses + " volte in 90 giorni" : "") +
        " · inizia adesso",
    },
    act: { type: "gym", routineId: r.id },
    reason: "routine",
    weight: r.uses,
  }));
  const used = new Map<string, number>();
  for (const d of days)
    for (const i of [...d.timed, ...d.untimed])
      if (kindEntry.has(i.kind.key))
        used.set(i.kind.key, (used.get(i.kind.key) ?? 0) + 1);
  const kindRowsUsed: AddCandidate[] = [...used].map(([key, n]) => ({
    key: "k:" + key,
    entry: {
      ...kindEntry.get(key)!.entry,
      meta: inPlace ? n + " in 7 giorni" : F.plural(n, "volta", "volte") + " in 7 giorni",
      value: key === "water" && oneTap ? "+500 ml" : "",
    },
    act:
      key === "water" && oneTap
        ? { type: "pour", ml: 500 }
        : { type: "open", href: kindEntry.get(key)!.href },
    reason: "kind",
    weight: n,
  }));
  const recentRows: AddCandidate[] = recent.map((i, n) => {
    const { href: _h, hrefLabel: _l, ...entry } = present(i);
    return {
      key: "m:" + i.id,
      entry: { ...entry, value: "+" },
      act: {
        type: "open",
        href:
          `/aggiungi/pasto?giorno=${day}&da=${i.id}${st}${ora}` +
          (i.kind.key === "intake" ? "&per=assunzione" : ""),
      },
      reason: "recent",
      weight: -n,
    };
  });
  const candidates = [
    ...planned,
    ...usualRows,
    ...(oneTap ? routineRows : []),
    ...kindRowsUsed,
    ...recentRows,
  ];
  // From an area: its own kinds only, when it has any lately (else everything).
  const mine = area
    ? candidates.filter((c) => areaOfFam(c.entry.fam ?? "") === area)
    : candidates;
  const ranked = rankAdd(mine.length > 0 ? mine : candidates);
  // «Tutti i tipi»: the doors with no value of their own, then every kind, grouped.
  const byHand: AddDoor[] = [
    {
      key: "meal",
      href: meal,
      entry: { fam: "food", of: { kind: "meal" }, title: "Pasto" },
    },
    {
      key: "intake",
      href: `/aggiungi/assunzione?giorno=${day}`,
      entry: {
        fam: "food",
        of: { kind: "meal" },
        title: "Assunzione",
        meta: "caffè, creatina, integratori",
      },
    },
    {
      key: "session",
      href: "/palestra",
      entry: { fam: "train", of: { kind: "session" }, title: "Sessione" },
    },
    {
      key: "activity",
      href: `/aggiungi/attivita?giorno=${day}`,
      entry: {
        fam: "train",
        of: { kind: "session", pattern: "run" },
        title: "Attività fatta",
        meta: "corsa, bici, cardio: già fatta",
      },
    },
    // a tragitto is logged from its percorso; with none yet, where one is made
    ...(routes.length > 0
      ? routes.map((r): AddDoor => ({
          key: "p:" + r.id,
          act: tripAct(r.id),
          entry: {
            fam: "train",
            of: { kind: "trip" },
            title: r.name,
            meta: [
              MODE_WORDS[r.mode] ?? r.mode,
              r.distanceKm !== null ? F.num(r.distanceKm, "km") : "",
            ]
              .filter(Boolean)
              .join(" · "),
            value: "+",
          },
        }))
      : [
          {
            key: "trip",
            href: "/corpo/elenco?vista=percorsi",
            entry: {
              fam: "train",
              of: { kind: "trip" },
              title: "Tragitto",
              meta: "prima un percorso",
            },
          },
        ]),
    {
      key: "movement",
      href: `/aggiungi/spesa?giorno=${day}`,
      entry: { fam: "money", of: { kind: "movement" }, title: "Spesa" },
    },
  ];
  const doors = byHand
    .filter((d) => here(d.entry))
    .concat(rows.map((r): AddDoor => ({ key: r.key, href: r.href, entry: r.entry })));
  const ofArea = (rows: readonly { entry: BoxEntry }[]) =>
    area !== null && rows.some((r) => areaOfFam(r.entry.fam ?? "") === area);
  // «Tutti i tipi»: the area's group first (stable sort keeps the rest in order).
  const groups = groupKinds(doors).sort(
    (a, b) => Number(ofArea(b.rows)) - Number(ofArea(a.rows)),
  );
  return {
    day,
    isToday,
    when,
    back,
    minute: now,
    meta: (isToday ? "oggi" : F.Day(day)) + (area ? " · " + AREA_NAME[area] : ""),
    targets,
    ranked: ranked.map(({ key, entry, act }) => ({ key, entry, act })),
    groups,
    doors: doors.length,
    make: [
      {
        key: "food",
        href:
          "/cibo/cibo/nuovo?torna=" + encodeURIComponent("/aggiungi/pasto?giorno=" + day),
        entry: {
          fam: "food",
          title: "Nuovo ingrediente",
          meta: "a mano, dall’etichetta",
        },
      },
      {
        key: "exercise",
        href: "/corpo/esercizio/nuovo",
        entry: { fam: "train", title: "Nuovo esercizio" },
      },
      ...(catalogType("tracker")?.away
        ? []
        : [
            {
              key: "tracker",
              href: "/oggi/tracker/nuovo",
              entry: {
                fam: "habit",
                title: "Nuovo tracker",
                meta: "qualsiasi cosa: un numero, un voto, un segno",
              },
            },
          ]),
    ],
  };
}
