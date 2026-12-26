// W-42 (PAT-43, VIS-110, PAT-13): the schede's «+» makes one in place and opens its own box — never
// a window under the head, never a page (the user, 26 Dec: «Un'unica via di visualizzazione»).
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import type * as Kit from "@lifeos/kit";
import { training } from "@/i18n/training";
import { RoutineShelf } from "./RoutineShelf";
import { RoutinePlanBox } from "./routine-box";

const seen = vi.hoisted(() => ({
  list: [] as Record<string, unknown>[],
  box: [] as Record<string, unknown>[],
  /** What a box has read when it opens; none: still read. */
  view: null as { sessions: { id: string; day: string }[]; on: string } | null,
}));
vi.mock("./picked-view", () => ({
  usePickedView: () => ({
    open: true,
    setOpen: () => {},
    picked: null,
    pick: () => {},
    view: seen.view && { ground: null, voto: null, ...seen.view },
  }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));
vi.mock("@lifeos/kit", async (orig) => {
  const kit = await orig<typeof Kit>();
  const watch = (piece: unknown, to: object[]) =>
    ((p: object) => (to.push(p), createElement(piece as never, p as never))) as never;
  return {
    ...kit,
    Collection: watch(kit.Collection, seen.list),
    PlanBox: watch(kit.PlanBox, seen.box),
  };
});

const W = training.routine;
const row = (name: string, exercises: string[], done = false) => ({
  id: name,
  name,
  uses: 0,
  done,
  exercises: exercises.map((x) => ({ exerciseId: x, name: x })),
});
const make = vi.fn(async (name: string) =>
  name === "Push" ? { refused: W.errors.taken } : { made: name },
);
const server = {
  make: { routine: make },
  routine: { view: vi.fn(), offers: vi.fn(), exercise: vi.fn() },
} as unknown as ComponentProps<typeof RoutineShelf>["server"];

beforeEach(() => {
  seen.view = null;
  seen.list.length = 0;
  seen.box.length = 0;
});

it("«+» is a button that makes the name typed: no link, no window, no step after", async () => {
  const html = renderToStaticMarkup(
    createElement(RoutineShelf, { routines: [row("Gambe", ["Squat"])], server }),
  );
  const plus = html.match(/<(\w+)[^>]*k-kinadd[^>]*>/)!;
  expect(plus[1]).toBe("button");
  expect(plus[0]).toContain(`aria-label="${W.newTitle}"`);
  expect(html).not.toMatch(/href="[^"]*(nuovo|componi)/);
  const list = seen.list[0]!;
  for (const other of ["addHref", "band", "head", "tiles"])
    expect(list[other], other).toBeUndefined();
  const onMake = list["onMake"] as (n: string) => Promise<unknown>;
  // null: made, the head is done; never `false`, which keeps it open for one more step
  expect(await onMake("Pull")).toBeNull();
  expect(make).toHaveBeenCalledWith("Pull");
  expect(await onMake("Push")).toBe(W.errors.taken);
});

type Box = {
  halves: { made: string; parts: string; panel: (p: string | null) => never };
  instruments: { key: string }[];
  openParts?: boolean;
  entry: { score?: unknown };
};
const box = (r: ReturnType<typeof row>) => {
  renderToStaticMarkup(
    createElement(RoutinePlanBox, {
      r,
      actions: [],
      startOpen: true,
      server: server.routine!,
      saved: async () => null,
      refused: () => {},
    }),
  );
  return seen.box.at(-1) as unknown as Box;
};
const drawn = (b: Box, picked: string | null) =>
  renderToStaticMarkup(createElement("div", null, b.halves.panel(picked)));

it("the new one and an old one are one box: «Sessioni» | «Esercizi», the add at the head", () => {
  for (const r of [row("Vuota", []), row("Gambe", ["Squat", "Affondi"], true)]) {
    const b = box(r);
    expect([b.halves.made, b.halves.parts]).toEqual(["Sessioni", "Esercizi"]);
    const html = drawn(b, null);
    expect(html.indexOf("k-iadd")).toBeGreaterThan(-1);
    expect(html).toContain(W.box.add);
    expect(html.split("k-iriga").length - 1).toBe(r.exercises.length);
  }
  const html = drawn(box(row("Gambe", ["Squat", "Affondi"], true)), null);
  expect(html.indexOf(W.box.add)).toBeLessThan(html.indexOf("Squat"));
  expect([...html.matchAll(/>(\d+°)</g)].map((m) => m[1])).toEqual(["1°", "2°"]);
  expect(html).toContain('href="/corpo/elenco?apri=Affondi"');
});

it("an empty one shows no session, no score, no place that waits (PRD-22)", () => {
  const b = box(row("Vuota", []));
  expect(b.instruments).toEqual([]);
  expect(b.entry.score).toBeUndefined();
  expect(drawn(b, "sessions")).toContain(W.box.none);
  // emptied after a session, its sessions are still read
  expect(box(row("Svuotata", [], true)).instruments).toHaveLength(1);
});

it("«Sessioni» holds the sessions done, each the door to its page; with none it says so", () => {
  const r = row("Gambe", ["Squat"], true);
  const day = (id: string, d: string) => ({ id, day: d });
  seen.view = { sessions: [day("b", "2026-12-15"), day("a", "2026-12-12")], on: "b" };
  const html = drawn(box(r), "sessions");
  const doors = [...html.matchAll(/href="([^"]*)"/g)].map((m) => m[1]);
  expect(doors).toEqual(["/corpo/sessione/b", "/corpo/sessione/a"]);
  for (const said of ["Martedì", "15 dic", "Sabato", "12 dic"])
    expect(html).toContain(said);
  // exercises and none done yet
  seen.view = { sessions: [], on: "next" };
  expect(drawn(box(r), "sessions")).toContain(W.box.none);
  // while they are read its place waits: never a half that opens on nothing
  seen.view = null;
  expect(drawn(box(r), "sessions")).toContain('aria-busy="true"');
});

it("a scheda opens on its exercises, empty or not", () => {
  for (const r of [row("Vuota", []), row("Gambe", ["Squat"], true)])
    expect(box(r).openParts).toBe(true);
});
