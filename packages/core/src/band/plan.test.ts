// W-233, BD-44: the facts planned against what is stored, and what a day reads when he typed too:
// no typed row changed, nothing doubled. Every row here is made up: the repo is public.
import { describe, expect, it } from "vitest";
import { logicalDay } from "../engines/time";
import { seeded, type Seeded } from "../verbs/property";
import {
  DEVICE,
  nightIn,
  nightsRead,
  planBand,
  bandFacts,
  rowsOfFact,
  SEAL,
  sealOf,
  type BandRows,
  type Fact,
  type NightRow,
  type StoredEntry,
} from ".";
import { ctx, day, minutes, night, none, read, ROME, sec } from "./test-band";

/** The store as the plan would leave it. */
function write(store: StoredEntry[], facts: readonly Fact[]): StoredEntry[] {
  const p = planBand(facts, store);
  const asRow = (f: Fact, id: string): StoredEntry => ({
    id,
    kind: f.kind,
    source: DEVICE,
    day: f.day,
    startAt: f.startAt,
    endAt: f.endAt,
    deleted: false,
    values: { ...f.values },
    seal: sealOf(f),
  });
  const to = new Map(p.change.map((c) => [c.id, c]));
  return [
    ...store.map((s) => {
      if (p.bin.includes(s.id)) return { ...s, deleted: true, joined: true };
      const c = to.get(s.id);
      return c ? { ...asRow(c.fact, s.id), ...(c.bed ? { startAt: c.bed } : {}) } : s;
    }),
    ...p.add.map((f) => asRow(f, f.id)),
  ];
}
const live = (store: StoredEntry[]) => store.filter((s) => !s.deleted);

describe("read again (W-233): nothing doubled, a cut night made whole, his hand respected", () => {
  const cut = night("2026-06-10T21:00Z", "2026-06-11T02:00Z", { ended: 0, deepMin: 20 });
  const all = night("2026-06-10T21:00Z", "2026-06-11T05:00Z");

  it("the same file twice writes nothing the second time", () => {
    const facts = read({
      nights: [all],
      days: [day("2026-06-09T22:00Z", 5, { hrRest: 60 }, 8)],
      minutes: minutes("2026-06-10T04:00Z", "2026-06-10T09:00Z", {
        "2026-06-10T08:00Z": 5,
      }),
    });
    const once = write([], facts);
    expect(planBand(facts, once)).toEqual({
      add: [],
      change: [],
      left: [],
      bin: [],
      carry: [],
      same: facts.map((f) => f.id),
    });
  });

  it("a cut night becomes the whole one in its own row, its start moved or not", () => {
    for (const bed of ["2026-06-10T21:00Z", "2026-06-10T20:40Z"]) {
      const first = write([], read({ nights: [cut] }));
      const then = write(first, read({ nights: [night(bed, "2026-06-11T05:00Z")] }));
      expect(live(then)).toHaveLength(1);
      expect(then[0]!.id).toBe(first[0]!.id);
      expect(nightIn(then[0]!.seal)).toMatchObject({ deepMin: 60 });
      expect(then[0]!.endAt!.toISOString()).toBe("2026-06-11T05:00:00.000Z");
      // the older file come back: nothing moves
      const back = read({ nights: [cut] });
      expect(planBand(back, then).left).toEqual([{ id: first[0]!.id, why: "older" }]);
    }
  });

  it("two pieces then read as one night: one row, the other in the bin", () => {
    const pieces = [
      night("2026-06-10T21:00Z", "2026-06-10T23:00Z"),
      night("2026-06-11T01:00Z", "2026-06-11T05:00Z"),
    ];
    const store = write([], read({ nights: pieces }));
    const then = write(store, read({ nights: [all] }));
    expect(live(then)).toHaveLength(1);
    expect(write(then, read({ nights: [all] }))).toEqual(then);
  });

  it("two pieces joined with another start: the night still grows, the piece this plan binned is no bin of theirs (band-5)", () => {
    const piece = (bed: string, wake: string) =>
      night(`2026-06-${bed}Z`, `2026-06-11T${wake}Z`, { ended: 0 });
    const [one, two] = [piece("10T21:00", "00:00"), piece("11T00:30", "03:00")];
    const joined = read({ nights: [piece("10T21:05", "03:30")] });
    // the band may start it again where the binned piece did
    for (const bed of ["10T21:05", "10T21:00", "11T00:30"])
      for (const pieces of [
        read({ nights: [one, two] }),
        read({ nights: [one, two] }).reverse(),
      ]) {
        const store = write(write([], pieces), joined);
        expect(live(store)).toHaveLength(1);
        const then = write(store, read({ nights: [piece(bed, "05:00")] }));
        expect(live(then).map((s) => s.endAt!.toISOString())).toEqual([
          "2026-06-11T05:00:00.000Z",
        ]);
        // the joined night binned by the user: it stays there, whatever the band says next
        const gone = store.map((s) => ({ ...s, deleted: true }));
        const plan = planBand(read({ nights: [piece("10T21:05", "05:00")] }), gone);
        expect(plan).toMatchObject({ add: [], change: [], left: [{ why: "bin" }] });
      }
  });

  it("a binned row the reading knows more than is said to be behind, a whole one is not (band-2)", () => {
    const facts = read({ nights: [cut] });
    const [row] = write([], facts);
    const binned = { ...row!, deleted: true };
    const later = read({ nights: [all] });
    expect(planBand(later, [binned]).left).toEqual([
      { id: row!.id, why: "bin", behind: later[0]!.id },
    ]);
    expect(planBand(facts, [binned]).left).toEqual([{ id: row!.id, why: "bin" }]);
    // corrected before it was binned: restored, it is theirs still
    const his = { ...binned, endAt: new Date("2026-06-11T02:30Z") };
    expect(planBand(later, [his]).left).toEqual([{ id: row!.id, why: "bin" }]);
  });

  it("steps after midnight whose minutes come a day late are counted once (band-4)", () => {
    const at = (iso: string) => sec(`2026-06-${iso}Z`);
    // 3000 on the 11th, 1000 at 00:30 and 5000 on the 12th; `late`: also 400 at 08:30 on the 12th
    const every = minutes("2026-06-11T02:00Z", "2026-06-13T03:00Z", {
      "2026-06-11T10:00Z": 3000,
      "2026-06-11T22:30Z": 1000,
      "2026-06-12T06:30Z": 400,
      "2026-06-12T12:00Z": 5000,
    });
    const days = [day("2026-06-11T22:00Z", 6400, {}, 8)];
    const file = (hole: string | null, more: Partial<BandRows> = { days }) =>
      read({
        ...more,
        minutes: every.filter((m) => !hole || m.at < at("11T22:00") || m.at >= at(hole)),
      });
    const counts = (store: StoredEntry[]) =>
      store
        .filter((s) => s.kind === "steps")
        .map((s) => s.values["steps"])
        .slice(0, 2);
    // the hole up to the day's start, then past it
    for (const hole of ["12T02:00", "12T08:00"]) {
      const first = write([], file(hole));
      expect(counts(first)).toEqual([3000, 6400]);
      const then = write(first, file(null));
      expect(counts(then)).toEqual([4000, 5400]);
      // read again, or the older file come back: nothing moves
      expect(planBand(file(null), then).change).toEqual([]);
      expect(write(then, file(hole))).toEqual(then);
      // a file with no summary yet finds no minute: the count stays
      expect(counts(write(first, file(hole, {})))).toEqual([3000, 6400]);
      // the user's own count on the day stays theirs
      const his = first.map((s) =>
        s.values["steps"] === 6400 ? { ...s, values: { steps: 7000 } } : s,
      );
      expect(counts(write(his, file(null)))).toEqual([4000, 7000]);
    }
  });

  it("a row of the band he changed or binned stays as he left it", () => {
    const facts = read({ nights: [cut] });
    const [row] = write([], facts);
    const later = read({ nights: [all] });
    const his = { ...row!, endAt: new Date("2026-06-11T02:30Z") };
    expect(planBand(later, [his])).toMatchObject({
      add: [],
      change: [],
      left: [{ id: row!.id, why: "his" }],
    });
    const binned = { ...row!, deleted: true };
    expect(planBand(later, [binned])).toMatchObject({
      add: [],
      change: [],
      left: [{ id: row!.id, why: "bin" }],
    });
    // his quality on the band's night is no change of what the band said
    const rated = { ...row!, values: { ...row!.values, quality: 4 } };
    expect(planBand(later, [rated]).change).toHaveLength(1);
  });

  it("a night whose bed alone was corrected keeps it, and still gets its waking (BD-44)", () => {
    const [row] = write([], read({ nights: [cut] }));
    const bed = new Date("2026-06-10T21:30Z");
    const store = [{ ...row!, startAt: bed }];
    // the same cut night again: nothing new to say
    expect(planBand(read({ nights: [cut] }), store).change).toEqual([]);
    const whole = read({ nights: [all] });
    const then = write(store, whole);
    expect(live(then)).toHaveLength(1);
    expect(then[0]!.startAt).toEqual(bed);
    expect(then[0]!.endAt!.toISOString()).toBe("2026-06-11T05:00:00.000Z");
    // read again, and an older file come back: nothing moves
    expect(planBand(whole, then).change).toEqual([]);
    expect(write(then, read({ nights: [cut] }))).toEqual(then);
    // bed and waking both corrected: theirs, whole
    const both = { ...row!, startAt: bed, endAt: new Date("2026-06-11T02:30Z") };
    expect(planBand(whole, [both])).toMatchObject({
      change: [],
      left: [{ id: row!.id, why: "his" }],
    });
  });

  it("an older file's shorter night, though ended, does not shorten a longer one", () => {
    const store = write([], read({ nights: [all] }));
    const shorter = read({ nights: [night("2026-06-10T21:00Z", "2026-06-11T03:00Z")] });
    expect(planBand(shorter, store)).toMatchObject({
      add: [],
      change: [],
      left: [{ id: store[0]!.id, why: "older" }],
    });
  });

  it("an id held by a typed row is left alone, whatever that row is", () => {
    const facts = read({ nights: [all] });
    const typed = { ...write([], facts)[0]!, source: "typed" };
    expect(planBand(facts, [typed])).toEqual({
      add: [],
      change: [],
      same: [],
      left: [{ id: typed.id, why: "his" }],
      bin: [],
      carry: [],
    });
  });

  it("a fact's rows carry its numbers and its seal", () => {
    const [f] = read({ nights: [all] });
    const { entry, values } = rowsOfFact(f!);
    expect(entry).toMatchObject({ id: f!.id, source: "device", status: "done" });
    expect(values).toEqual([
      { entryId: f!.id, field: SEAL, num: null, text: sealOf(f!) },
    ]);
  });
});

/** The text of a night of the band's. */
const textOf = (whole: boolean) =>
  JSON.stringify({ print: "x", whole, minutes: { deepMin: 60 } });

/** A made-up band over some days, and the file as it was at an earlier moment. */
function someBand(r: Seeded): { all: BandRows; upTo: (at: number) => BandRows } {
  const from = sec("2026-10-22T22:00Z");
  const list: BandRows["minutes"] = [];
  for (let at = from; at < from + 4 * 86400; at += 60)
    list.push({ device: 1, at, steps: r.next() < 0.03 ? r.int(1, 90) : 0 });
  const nights = [0, 1, 2, 3].map((d) => {
    const bed = from + d * 86400 + r.int(-120, 240) * 60;
    return { bed, wake: bed + r.int(120, 560) * 60 };
  });
  const upTo = (t: number): BandRows => ({
    ...none,
    minutes: list.filter((m) => m.at < t),
    days: [],
    nights: nights
      .filter((n) => n.bed + 3600 < t)
      .map((n) => ({
        device: 1,
        at: n.bed * 1000,
        bed: n.bed * 1000,
        wake: Math.min(n.wake, t) * 1000,
        ended: n.wake <= t ? 1 : 0,
        deepMin: 10,
        lightMin: Math.round((Math.min(n.wake, t) - n.bed) / 60),
        remMin: 0,
        awakeMin: 0,
      })),
  });
  return { all: upTo(from + 5 * 86400), upTo };
}

describe("two bands, and the user's hand on the rows (W-233)", () => {
  it("random facts, moves and bins, read three times: never a stored id added, then nothing to do", () => {
    const r = seeded(6581);
    const met = { moved: 0, binned: 0, overlap: 0 };
    for (let i = 0; i < 400; i++) {
      const from = Date.parse("2026-06-10T14:00Z");
      const nights = (device: number) => {
        const out: BandRows["nights"] = [];
        let at = from + r.int(0, 300) * 60_000;
        for (let k = 0; k < r.int(1, 4); k++) {
          const end = at + r.int(20, 500) * 60_000;
          const iso = (t: number) => new Date(t).toISOString();
          out.push({ ...night(iso(at), iso(end), { ended: r.pick([0, 1]) }), device });
          at = end + r.int(1, 600) * 60_000;
        }
        return out;
      };
      const file = (list: BandRows["nights"]) =>
        bandFacts(
          {
            ...none,
            devices: [
              { device: 1, key: "one" },
              { device: 2, key: "two" },
            ],
            nights: list,
          },
          ctx,
        );
      const all = [...nights(1), ...nights(2)];
      let store = write([], file(all.filter(() => r.next() < 0.7)));
      store = store.map((s) => {
        const at = r.next();
        if (at < 0.2) met.binned++;
        if (at >= 0.2 && at < 0.5) met.moved++;
        if (at < 0.2) return { ...s, deleted: true };
        const by = (n: number) => new Date(n + r.int(-400, 400) * 60_000);
        return at < 0.5 ? { ...s, startAt: by(+s.startAt!) } : s;
      });
      const facts = file(all);
      met.overlap += Number(
        facts.some((f) =>
          facts.some((g) => g !== f && f.startAt! < g.endAt! && g.startAt! < f.endAt!),
        ),
      );
      for (const n of [1, 2, 3]) {
        const p = planBand(facts, store);
        const ids = new Set(store.map((s) => s.id));
        expect(p.add.filter((f) => ids.has(f.id))).toEqual([]);
        if (n > 1) expect(p).toMatchObject({ add: [], change: [], bin: [] });
        store = write(store, facts);
        expect(new Set(store.map((s) => s.id)).size).toBe(store.length);
      }
    }
    for (const n of Object.values(met)) expect(n).toBeGreaterThan(50);
  });
});

describe("typed against band, on random cases (floors rule 5)", () => {
  it("files read in any order, any times: no typed row changed, one row a fact", () => {
    const r = seeded(233);
    let seen = 0;
    for (let i = 0; i < 60; i++) {
      const { all, upTo } = someBand(r);
      const from = all.minutes[0]!.at;
      const typed: StoredEntry[] = Array.from({ length: r.int(1, 8) }, (_, k) => {
        const start = new Date((from + r.int(0, 5000) * 60) * 1000);
        const kind = r.pick(["steps", "sleep", "nap", "vitals"]);
        const span = kind === "sleep" || kind === "nap";
        return {
          id: `typed-${k}`,
          kind,
          day: logicalDay(start, ROME),
          startAt: start,
          source: r.pick(["typed", "quick", "import", "derived"]),
          endAt: span ? new Date(start.getTime() + r.int(1, 600) * 60_000) : null,
          deleted: r.next() < 0.1,
          values: kind === "steps" ? { steps: r.int(0, 20000) } : {},
          seal: null,
        };
      });
      const before = JSON.stringify(typed);
      let store = typed;
      const times = Array.from({ length: 5 }, () => from + r.int(60, 6000) * 60);
      for (const t of times) store = write(store, bandFacts(upTo(t), ctx));
      store = write(store, bandFacts(all, ctx));
      const his = store.filter((s) => s.source !== DEVICE);
      expect(JSON.stringify(his)).toBe(before);
      seen += his.length;
      // whatever order the files came in, the band's live rows are the whole file's facts
      const facts = bandFacts(all, ctx);
      const shape = (x: {
        day: string;
        startAt: Date | null;
        endAt: Date | null;
        values: Record<string, number>;
      }) =>
        [x.day, x.startAt?.getTime(), x.endAt?.getTime(), x.values["steps"]].join(" ");
      const band = live(store).filter((s) => s.source === DEVICE);
      expect(band.map(shape).sort()).toEqual(facts.map(shape).sort());
      expect(new Set(store.map((s) => s.id)).size).toBe(store.length);
      expect(planBand(facts, store)).toMatchObject({ add: [], change: [], bin: [] });
    }
    expect(seen).toBeGreaterThan(100);
  });

  it("each typed night is read or kept, once; what is read never overlaps", () => {
    const r = seeded(61);
    const seen = { band: 0, typed: 0, differ: 0 };
    for (let i = 0; i < 400; i++) {
      const rows: (NightRow & { id: string })[] = [];
      let at = Date.parse("2026-06-10T18:00Z");
      const put = (source: string, start: number, min: number) =>
        rows.push({
          id: `${source}-${rows.length}`,
          band: source === DEVICE ? textOf(r.next() < 0.9) : null,
          start: new Date(start),
          end: new Date(start + min * 60_000),
        });
      for (let d = 0; d < 3; d++) {
        const len = r.int(120, 600);
        const off = () => r.pick([0, r.int(-30, 30), r.int(-200, 200)]);
        if (r.next() < 0.8) put(DEVICE, at, len);
        if (r.next() < 0.8) put("typed", at + off() * 60_000, Math.max(20, len + off()));
        at += 24 * 3_600_000;
      }
      const before = JSON.stringify(rows);
      const got = nightsRead(rows);
      expect(JSON.stringify(rows)).toBe(before);
      const all = got.flatMap((n) => [...n.read, ...n.kept]).map((x) => x.id);
      for (const x of rows.filter((y) => !y.band))
        expect(all.filter((id) => id === x.id)).toHaveLength(1);
      expect(new Set(all)).toEqual(new Set(rows.map((x) => x.id)));
      const spans = got.flatMap((n) => n.read).sort((a, b) => +a.start - +b.start);
      spans
        .slice(1)
        .forEach((s, k) => expect(+s.start).toBeGreaterThanOrEqual(+spans[k]!.end));
      for (const n of got) {
        seen[n.from]++;
        if (n.differ) seen.differ++;
        // never silent: the band read over a typed night only when the two are the same
        if (n.from === "band" && n.kept.length) expect(n.differ).toBe(false);
      }
    }
    for (const n of Object.values(seen)) expect(n).toBeGreaterThan(50);
  });

  it("the rule, case by case", () => {
    const row = (source: string, start: string, end: string) => ({
      band: source === DEVICE ? textOf(true) : null,
      start: new Date(start),
      end: new Date(end),
    });
    const band = row(DEVICE, "2026-06-10T21:00Z", "2026-06-11T05:00Z");
    const close = row("typed", "2026-06-10T21:30Z", "2026-06-11T04:40Z");
    const far = row("typed", "2026-06-10T21:31Z", "2026-06-11T05:00Z");
    const one = (...rows: NightRow[]) =>
      nightsRead(rows).map((n) => [n.from, n.kept.length, n.differ]);
    expect(one(band)).toEqual([["band", 0, false]]);
    expect(one(close)).toEqual([["typed", 0, false]]);
    expect(one(band, close)).toEqual([["band", 1, false]]);
    expect(one(band, far)).toEqual([["typed", 1, true]]);
    // not ended yet: his, and no quarrel with a night half read
    expect(one({ ...band, band: textOf(false) }, close)).toEqual([["typed", 1, false]]);
    // his night in two pieces is one night
    const a = row("typed", "2026-06-10T21:00Z", "2026-06-11T01:00Z");
    const b = row("typed", "2026-06-11T01:30Z", "2026-06-11T05:00Z");
    expect(one(band, a, b)).toEqual([["band", 2, false]]);
    // a nap he typed the band did not see is still his
    const nap = row("typed", "2026-06-11T13:00Z", "2026-06-11T13:40Z");
    expect(one(band, nap)).toEqual([
      ["band", 0, false],
      ["typed", 0, false],
    ]);
  });
});
