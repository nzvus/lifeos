import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { disusedIds, preferredIds } from "../catalog/disused";
import type { Db } from "../db/db";
import * as s from "../db/schema";
import { createTestDb, createTestUser } from "../db/test-db";
import { ownerFromVerifiedSession, type Owner } from "../identity/owner";
import { readRoutes } from "../movement/routes";
import { disusedTraining } from "./disused";
import { readRoutineSession } from "./log";
import { readExercises, readRoutines } from "./read";

/** The gym's types' life read with the reads there are (MOD-20 «disusato», W-78): no new read. */
describe("an esercizio's, a scheda's, a percorso's life rides on its own read (MOD-20)", () => {
  let db: Db;
  let close: () => Promise<void>;
  let a: Owner;
  let b: Owner;
  const TODAY = "2026-12-04";
  const made = new Date("2026-10-02T08:00:00Z");
  const ids: Record<string, string> = {};

  beforeAll(async () => {
    const t = await createTestDb();
    db = t.db as unknown as Db;
    close = t.close;
    a = ownerFromVerifiedSession(await createTestUser(t.db, "a@example.test"));
    b = ownerFromVerifiedSession(await createTestUser(t.db, "b@example.test"));
    const item = async (catalog: string, name: string, owner = a) => {
      const [r] = await db
        .insert(s.catalogItems)
        .values({ userId: owner.id, catalog, name, createdAt: made })
        .returning({ id: s.catalogItems.id });
      ids[name] = r!.id;
      return r!.id;
    };
    const entry = async (
      kind: string,
      day: string,
      itemId: string,
      parentId?: string,
      owner = a,
    ) => {
      const [e] = await db
        .insert(s.entries)
        .values({
          userId: owner.id,
          kind,
          day,
          status: "done",
          itemId,
          ...(parentId ? { parentId } : {}),
        })
        .returning({ id: s.entries.id });
      return e!.id;
    };
    const sets = (entryId: string, warmup: boolean, owner = a) =>
      db.insert(s.trainingSets).values({
        userId: owner.id,
        entryId,
        position: 0,
        reps: 8,
        loadKg: "40",
        done: true,
        warmup,
      });
    const row = await item("exercise", "Pulley row");
    const curl = await item("exercise", "Curl");
    const squat = await item("exercise", "Squat");
    const plank = await item("exercise", "Plank");
    const pull = await item("routine", "Pull");
    const lower = await item("routine", "Lower");
    await db.insert(s.catalogParts).values([
      { userId: a.id, itemId: pull, position: 0, partItemId: row },
      { userId: a.id, itemId: pull, position: 1, partItemId: curl },
      { userId: a.id, itemId: lower, position: 0, partItemId: squat },
    ]);
    // Pull trained three times, the last one four days ago; one more over 90 days ago
    for (const day of ["2026-08-20", "2026-11-20", "2026-11-25", "2026-11-30"]) {
      const session = await entry("session", day, pull);
      await sets(await entry("session_exercise", day, row, session), false);
    }
    // Plank: in a session once, but only a warm-up set — never trained
    const loose = await entry("session", "2026-11-30", pull);
    await sets(await entry("session_exercise", "2026-11-30", plank, loose), true);
    const home = await item("route", "Casa-Uni");
    await item("route", "Casa-Comitato");
    await entry("trip", "2026-08-01", home);
    await entry("trip", "2026-11-30", home);
    // another person's log never counts in his
    const other = await item("exercise", "Altrui", b);
    await sets(
      await entry("session_exercise", "2026-12-01", other, undefined, b),
      false,
      b,
    );
  });
  afterAll(() => close());

  it("an esercizio's sessions ever are the done ones with a work set, with their newest day", async () => {
    const all = await readExercises(db, a);
    const life = (name: string) => all.find((x) => x.name === name)!.life;
    expect(life("Pulley row")).toEqual({
      uses: 4,
      last: "2026-11-30",
      made: "2026-10-02",
    });
    expect(life("Plank")).toEqual({ uses: 0, last: null, made: "2026-10-02" });
    expect(life("Squat")).toEqual({ uses: 0, last: null, made: "2026-10-02" });
    expect((await readExercises(db, b))[0]!.life.uses).toBe(1);
    // a list's reader gives the day: the preferito's days ride on the same read
    const listed = await readExercises(db, a, TODAY);
    expect(listed.find((x) => x.name === "Pulley row")!.life.recent).toEqual([
      "2026-11-20",
      "2026-11-25",
      "2026-11-30",
    ]);
    expect([...preferredIds(listed, TODAY)]).toEqual([ids["Pulley row"]]);
  });

  it("a scheda's session is its last one done, or its own one asked; his alone (W-129 (24), REL-21)", async () => {
    const dayOf = async (id: string | null) =>
      (await db.select().from(s.entries).where(eq(s.entries.id, id!)))[0]!.day;
    const last = await readRoutineSession(db, a, ids["Pull"]!);
    expect(await dayOf(last)).toBe("2026-11-30");
    const all = await db
      .select()
      .from(s.entries)
      .where(eq(s.entries.itemId, ids["Pull"]!));
    const old = all.find((x) => x.day === "2026-08-20")!.id;
    expect(await readRoutineSession(db, a, ids["Pull"]!, old)).toBe(old);
    // one that is not this scheda's is never drawn as its own
    expect(await readRoutineSession(db, a, ids["Lower"]!, old)).toBeNull();
    // another person asks for his routine, or his session: nothing (the data boundary)
    expect(await readRoutineSession(db, b, ids["Pull"]!)).toBeNull();
    expect(await readRoutineSession(db, b, ids["Pull"]!, old)).toBeNull();
  });

  it("a scheda's 90 days stay as they were; its life counts every session", async () => {
    const routines = await readRoutines(db, a, TODAY, await readExercises(db, a));
    const pull = routines.find((r) => r.name === "Pull")!;
    // five sessions ever (the loose one too), four in the 90 days
    expect(pull.uses).toBe(4);
    expect(pull.life).toEqual({
      uses: 5,
      last: "2026-11-30",
      made: "2026-10-02",
      // its days in the preferito's window: two sessions on 30 Nov are one day
      recent: ["2026-11-20", "2026-11-25", "2026-11-30"],
    });
    expect([...preferredIds(routines, TODAY)]).toEqual([pull.id]);
    expect(routines.find((r) => r.name === "Lower")!.life.uses).toBe(0);
  });

  it("a percorso's window stays as it was; its life counts every tragitto", async () => {
    const routes = await readRoutes(db, a, "2026-09-05");
    const home = routes.find((r) => r.name === "Casa-Uni")!;
    expect(home.uses).toBe(1);
    expect(home.life).toEqual({ uses: 2, last: "2026-11-30", made: "2026-10-02" });
    const listed = await readRoutes(db, a, "2026-09-05", TODAY);
    expect(listed.find((r) => r.name === "Casa-Uni")!.life.recent).toEqual([
      "2026-11-30",
    ]);
    expect([...disusedIds(routes, TODAY)]).toEqual([ids["Casa-Comitato"]]);
    expect(await readRoutes(db, b, "2026-09-05")).toEqual([]);
  });

  it("disusati: the scheda never trained and its esercizio; the live scheda keeps its own", async () => {
    const exercises = await readExercises(db, a);
    const routines = await readRoutines(db, a, TODAY, exercises);
    const away = disusedTraining(exercises, routines, TODAY);
    const names = Object.entries(ids)
      .filter(([, id]) => away.has(id))
      .map(([n]) => n)
      .sort();
    // «Curl» was never done but Pull holds it; «Plank» is in no routine
    expect(names).toEqual(["Lower", "Plank", "Squat"]);
  });
});
