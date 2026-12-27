// The days a box holds (W-219): whatever order the answers come in, it draws the last one asked after
// the last write; read again they lose nothing; not read, it says so; the focus stays on its key.
import { describe, expect, it, vi } from "vitest";
import type { ThingDay } from "@lifeos/core/plans/thing-days";
import type { IsoDate } from "@lifeos/core/engines/time";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: () => {} }) }));
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));

import { page } from "../../../../../packages/kit/src/test-react";
import { at, box, d, day, onAPage, TODAY, use, type Box } from "./testing/test-days";
import type { DaysRead } from "./thing-day";

onAPage();

describe("the days held are those of the last answer, whatever order answers come in", () => {
  const D = 18;
  /** A server that answers what stands when it is asked, for the span asked; `hold`: later. */
  const world = (b: Box, over: Partial<DaysRead> = {}) => {
    const w = {
      days: [day(12, { uses: [use("u0")] }), at("coming, planned by hand").on],
      hold: null as ((p: unknown) => boolean) | null,
      down: false,
      go: [] as (() => void)[],
      out: () => (w.days = w.days.filter((x) => x.day !== d(D))),
      back: () => (w.days = [...w.days, at("coming, planned by hand").on]),
      reads: [] as unknown[],
    };
    b.server.read.mockImplementation(async (_: string, p: unknown) => {
      w.reads.push(p);
      if (w.down) throw new TypeError("Failed to fetch");
      const q = p as { from?: IsoDate; to?: IsoDate; before?: IsoDate };
      const from = q.from ?? (q.before ? ("2026-11-01" as IsoDate) : (over.from ?? d(5)));
      const to = q.to ?? (q.before ? d(4) : d(23));
      const answer: DaysRead = {
        ...{ catalog: "routine", boundary: 0, now: 600, more: true, later: null, repeats: [] },
        ...{ today: TODAY, before: 10, after: 7, from, to },
        days: w.days.filter((x) => x.day >= from && x.day <= to),
      };
      if (w.hold?.(p)) await new Promise<void>((r) => w.go.push(r));
      return answer;
    });
    b.server.act.mockImplementation(async (_, ask) => {
      b.acts.push(ask);
      w.out();
      return { ok: true, undo: "token" };
    });
    return w;
  };
  const start = async (over: Partial<DaysRead> = {}, more: ThingDay[] = []) => {
    const b = box(at("coming, planned by hand"));
    const w = world(b, over);
    w.days.push(...more);
    await b.settle();
    b.tap(b.cell());
    await b.settle();
    return { b, w };
  };
  const PLANNED = at("coming, planned by hand").opened;
  const EMPTY = ["venerdì 18", "Prevedi alle 18:00", "Ripeti", "Vai al giorno"];

  it("«Annulla» while the write's own read is on its way: the older answer is dropped", async () => {
    const { b, w } = await start();
    w.hold = () => true;
    b.tap(b.key("Togli"));
    await b.settle();
    w.hold = null;
    w.back();
    b.toasts[0]!.undone!();
    await b.settle();
    w.go.splice(0).forEach((go) => go());
    await b.settle();
    expect(b.opened()).toEqual(PLANNED);
  });

  it("a month asked before a write: its answer is dropped and it is asked again", async () => {
    const { b, w } = await start();
    w.hold = (p) => "from" in (p as object);
    b.tap(b.title());
    await b.settle();
    w.hold = null;
    b.tap(b.key("Togli"));
    await b.settle();
    w.go.splice(0).forEach((go) => go());
    await b.settle();
    expect(b.opened()).toEqual(EMPTY);
    expect(b.cell()["className"]).not.toContain("planned");
    const month = { from: d(1), to: d(31) };
    expect(
      w.reads.filter((p) => JSON.stringify(p) === JSON.stringify(month)),
    ).toHaveLength(2);
  });

  it("«+10» answered while the days are read again: the older ones stay", async () => {
    const old = { ...day(12, { uses: [use("u9")] }), day: "2026-11-20" as IsoDate };
    const { b, w } = await start({}, [old]);
    w.hold = (p) => "from" in (p as object);
    b.tap(b.key("Togli"));
    await b.settle();
    b.tap(b.one((p) => p["className"] === "k-chip k-hchip k-listnext"));
    await b.settle();
    expect(b.cell(old.day)["className"]).toContain("used");
    w.go.splice(0).forEach((go) => go());
    await b.settle();
    expect(b.cell(old.day)["className"]).toContain("used");
    expect(b.opened()).toEqual(EMPTY);
  });

  it("«Annulla» after the box was shut and opened again: the days there now are read again", async () => {
    const { b, w } = await start();
    b.tap(b.key("Togli"));
    await b.settle();
    const { undone } = b.toasts[0]!;
    b.leave();
    const next = box(at("coming, planned by hand"));
    const now = world(next);
    now.out();
    await next.settle();
    next.tap(next.cell());
    await next.settle();
    expect(next.opened()).toEqual(EMPTY);
    now.back();
    w.back();
    undone!();
    await next.settle();
    expect(next.opened()).toEqual(PLANNED);
  });

  it("written and not read again: the day says so, and the next touch reads it", async () => {
    for (const touch of ["Riprova", "title"]) {
      const { b, w } = await start();
      b.server.act.mockImplementationOnce(async () => {
        w.out();
        w.down = true;
        return { ok: true, undo: "token" };
      });
      b.tap(b.key("Togli"));
      await b.settle();
      expect(b.opened()).toEqual(["venerdì 18", "La rete non risponde.", "Riprova"]);
      w.down = false;
      b.tap(touch === "title" ? b.title() : b.key("Riprova"));
      await b.settle();
      expect(b.opened()).toEqual(EMPTY);
      b.leave();
    }
  });

  it("after a write a row of years keeps its oldest marks", async () => {
    const old = { ...day(12, { uses: [use("u9")] }), day: "2023-02-03" as IsoDate };
    const { b } = await start({ from: "2023-01-01" as IsoDate }, [old]);
    b.tap(b.key("Togli"));
    await b.settle();
    expect(b.opened()).toEqual(EMPTY);
    expect(b.cell(old.day)["className"]).toContain("used");
  });

  it("the pressed key drawn anew keeps the focus; gone, the day's cell has it; no scroll", async () => {
    const { b } = await start();
    const focused: string[] = [];
    const el = (name: string) => ({
      focus: (o?: { preventScroll?: boolean }) =>
        void focused.push(name + (o?.preventScroll ? "" : " and scrolled")),
    });
    const time = {
      isConnected: true,
      querySelector: () => el("cell"),
      querySelectorAll: () =>
        b
          .now()
          .filter((e) => /^k-btn act/.test(String(e.props["className"])))
          .map((e) => el(b.named(e.props))),
    };
    const doc = page as unknown as { activeElement: unknown };
    const pressed = () => {
      const was = { isConnected: true, closest: () => time };
      doc.activeElement = was;
      return () => {
        was.isConnected = false;
        doc.activeElement = null;
      };
    };
    b.server.act.mockImplementation(async () => ({ ok: true, undo: "token" }));
    b.tap(b.key("Cambia ora"));
    const clock = b.one((p) => p["onMove"] && "value" in p) as unknown as {
      onMove: (t: string) => void;
    };
    clock.onMove("19:30");
    let gone = pressed();
    b.tap(b.key("Sposta alle 19:30"));
    gone();
    await b.settle();
    expect(focused).toEqual(["Cambia ora"]);
    b.server.act.mockImplementation(async () => ({ ok: false, refused: "changed" }));
    b.server.read.mockResolvedValue({
      ...{
        catalog: "routine",
        boundary: 0, now: 600,
        from: d(5),
        to: d(23),
        days: [],
        more: false,
      },
      ...{ later: null, repeats: [], today: TODAY, before: 0, after: 7 },
    });
    gone = pressed();
    b.tap(b.key("Togli"));
    gone();
    await b.settle();
    expect(focused).toEqual(["Cambia ora", "cell"]);
    doc.activeElement = undefined;
  });
});
