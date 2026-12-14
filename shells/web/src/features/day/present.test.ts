import { describe, expect, it } from "vitest";
import type { DayItem } from "@lifeos/core/day";
import { kindRegistry } from "@lifeos/core/kinds";
import { isRunning, present } from "./present";

const reg = kindRegistry();
const item = (kind: string, over: Partial<DayItem> = {}): DayItem => ({
  id: "x",
  kind: reg.get(kind),
  family: reg.get(kind).family,
  subcategory: null,
  status: "done",
  start: null,
  end: null,
  minute: null,
  item: null,
  blockId: null,
  values: {},
  lines: [],
  children: [],
  sets: [],
  money: null,
  fulfils: null,
  tags: [],
  source: "import",
  confidence: "1",
  note: "",
  ...over,
});

describe("a day item as a Box", () => {
  it("a meal with no energy and one line says how much: coffee 30 ml, not 0", () => {
    const coffee = (unit: string, kcal: string) =>
      present(
        item("meal", {
          lines: [
            {
              id: "l",
              name: "CAFFÉ",
              itemId: null,
              productId: null,
              quantity: "30.00",
              unit,
              values: { kcal },
            },
          ],
        }),
      ).value;
    expect(coffee("ml", "0")?.replace(/\u00a0/g, " ")).toBe("30 ml");
    expect(coffee("g", "2")).toBe("1");
  });

  it("a meal: named by its role, its foods under it, its kcal from the snapshot × servings, tags", () => {
    const b = present(
      item("meal", {
        subcategory: "breakfast",
        minute: 11 * 60 + 17,
        values: { servings: "2" },
        tags: ["post-workout"],
        lines: [
          {
            id: "l1",
            name: "AVENA",
            itemId: null,
            productId: null,
            quantity: "50",
            unit: "g",
            values: { kcal: "372" },
          },
          {
            id: "l2",
            name: "Lamponi",
            itemId: null,
            productId: null,
            quantity: "100",
            unit: "g",
            values: { kcal: "32.5" },
          },
        ],
      }),
    );
    expect(b).toMatchObject({
      fam: "food",
      sub: "breakfast",
      title: "Colazione",
      meta: "AVENA, Lamponi",
      value: "437",
      time: "11:17",
      // ×2 said on the row (FOOD-47).
      pills: [{ t: "dopo l’allenamento", of: { fam: "train" } }, { t: "×\u00a02" }],
    });
  });

  it("a coffee or creatine (no energy) keeps its own name, not the role of its hour", () => {
    const b = present(
      item("meal", {
        subcategory: "breakfast",
        lines: [
          {
            id: "c",
            name: "CAFFÉ",
            itemId: null,
            productId: null,
            quantity: "7.2",
            unit: "g",
            values: { kcal: "0" },
          },
        ],
      }),
    );
    expect(b).toMatchObject({ title: "CAFFÉ", meta: "" });
  });

  it("a meal with no role keeps its foods as its name", () => {
    const b = present(
      item("meal", {
        subcategory: null,
        lines: [
          {
            id: "l",
            name: "Pizza",
            itemId: null,
            productId: null,
            quantity: "300",
            unit: "g",
            values: { kcal: "250" },
          },
        ],
      }),
    );
    expect(b).toMatchObject({ title: "Pizza", meta: "" });
  });

  it("a session counts its done working sets and tonnage (warm-ups and assumed sets left out)", () => {
    const set = (reps: number, loadKg: string, warmup = false, done = true) =>
      ({ reps, loadKg, warmup, done }) as DayItem["sets"][number];
    const b = present(
      item("session", {
        children: [
          item("session_exercise", {
            sets: [
              set(8, "30", true),
              set(10, "60"),
              set(9, "60"),
              set(8, "60", false, false),
            ],
          }),
          item("session_exercise", { sets: [set(12, "0")] }),
        ],
      }),
    );
    // 10 × 60 + 9 × 60 = 1.140 kg over 3 working sets.
    expect(b.pills).toEqual([{ t: "3 serie" }, { t: "1.140" + "\u00a0" + "kg" }]);
  });

  it("a session: its length and the drawings of the exercises done, in order", () => {
    const one = {
      reps: 8,
      loadKg: null,
      warmup: false,
      done: true,
    } as DayItem["sets"][number];
    const ex = (name: string, pattern: string) =>
      item("session_exercise", {
        item: { id: name, name, drawing: { pattern } },
        sets: [one],
      });
    const b = present(
      item("session", {
        values: { durationMin: "62.0000", label: "Push" },
        children: [ex("Panca", "horizontal_press"), ex("Lento", "vertical_press")],
      }),
    );
    expect(b.title).toBe("Push");
    expect(b.value).toBe("62 min");
    expect(b.members).toEqual([
      { fam: "train", pattern: "horizontal_press", title: "Panca" },
      { fam: "train", pattern: "vertical_press", title: "Lento" },
    ]);
  });

  it("a run logged after the fact: its own minutes, its name, no «serie» (28 Oct)", () => {
    const run = {
      reps: null,
      loadKg: null,
      warmup: false,
      done: true,
      durationS: 2940,
    } as DayItem["sets"][number];
    const b = present(
      item("session", {
        values: { durationMin: "1.0000" },
        children: [
          item("session_exercise", {
            item: { id: "c", name: "Corsa", drawing: { pattern: "run" } },
            sets: [run],
          }),
        ],
      }),
    );
    expect([b.title, b.value, b.pills]).toEqual(["Corsa", "49\u00a0min", []]);
  });

  it("sleep from its span; a weigh-in with its context; a check-in as words", () => {
    const sleep = present(
      item("sleep", {
        start: new Date("2026-10-15T21:55:00Z"),
        end: new Date("2026-10-16T05:25:00Z"),
      }),
    );
    expect([sleep.title, sleep.value]).toEqual(["Sonno", "7\u00a0h 30"]);
    const w = present(
      item("weigh_in", { values: { weightKg: "74.2500", fasted: true } }),
    );
    expect([w.value, w.pills]).toEqual(["74,3 kg", [{ t: "a digiuno", state: "good" }]]);
    const c = present(item("checkin", { values: { mood: "3.0000", energy: "2.0000" } }));
    expect(c.meta).toBe("umore 3/5 · energia 2/5");
    expect(c.time).toBeUndefined();
  });

  it("planned is planned, skipped is faded and says so, an estimate says so", () => {
    expect(present(item("meal", { status: "planned" })).planned).toBe(true);
    const s = present(item("session", { status: "skipped" }));
    expect([s.faded, s.pills]).toEqual([true, [{ t: "saltato", state: "muted" }]]);
    expect(present(item("meal", { confidence: "0.60" })).pills).toEqual([
      { t: "stimato", state: "warn" },
    ]);
  });

  it("a kind of the person's own shows its first number with its unit", () => {
    const own = kindRegistry([
      {
        key: "guitar",
        domain: "work",
        shape: "interval",
        entryMode: "timer",
        archivedAt: null,
        definition: {
          family: "habit",
          fields: [{ key: "minutes", type: "number", unit: "min" }],
        },
      },
    ]).get("guitar");
    const b = present(
      item("meal", { kind: own, family: "habit", values: { minutes: "30" } }),
    );
    expect([b.title, b.value]).toEqual(["guitar", "30 min"]);
  });
});

describe("a meal's name, open, goes to its thing in the Elenco by id (W-50 (1), his §160, §210)", () => {
  const line = (itemId: string | null, name: string) => ({
    id: "l" + name,
    name,
    itemId,
    productId: null,
    quantity: "30",
    unit: "g",
    values: { kcal: "400" },
  });
  it("one cibo with no pasto: that cibo, not the pasti — by id, as a line keeps its logged name", () => {
    const e = present(item("meal", { lines: [line("food-1", "Savoiardi Esselunga")] }));
    expect(e.nameHref).toBe("/cibo/elenco?vista=cibi&apri=food-1");
  });
  it("a pasto, even of one line: that pasto by id", () => {
    const e = present(
      item("meal", {
        item: { id: "rec-1", name: "Porridge", drawing: {} },
        lines: [line("food-1", "Avena")],
      }),
    );
    expect(e.nameHref).toBe("/cibo/elenco?vista=pasti&apri=rec-1");
  });
  it("several cibi with no pasto, or a line with no cibo: no id, the name searched as before", () => {
    expect(
      present(item("meal", { lines: [line("a", "Pane"), line("b", "Olio")] })).nameHref,
    ).toBeUndefined();
    expect(
      present(item("meal", { lines: [line(null, "Pizza")] })).nameHref,
    ).toBeUndefined();
  });
});

describe("a kind of the person's own on Oggi", () => {
  const mine = kindRegistry([
    {
      key: "mal_di_testa",
      name: "Mal di testa",
      domain: "body",
      shape: "instant",
      entryMode: "form",
      archivedAt: null,
      definition: {
        family: "body",
        fields: [
          { key: "intensita", label: "Intensità", type: "scale", scale: 5 },
          { key: "farmaco", label: "Farmaco", type: "choice", choices: ["no", "sì"] },
          { key: "acqua", label: "Acqua", type: "number", unit: "ml" },
        ],
      },
    },
  ]).get("mal_di_testa");
  it("is named by its name, valued by its first number, each field with its word", () => {
    const e = present(
      item("chore", {
        kind: mine,
        family: "body",
        values: { intensita: "3", farmaco: "sì", acqua: "250" },
      }),
    );
    expect(e.title).toBe("Mal di testa");
    expect(e.value).toBe("250 ml");
    expect(e.meta).toBe("Intensità 3/5 · Farmaco sì");
  });
});

describe("a session on Oggi (session.md §6)", () => {
  const ex = (name: string, sets: number) =>
    item("session_exercise", {
      id: name,
      item: { id: name, name, drawing: {} } as unknown as DayItem["item"],
      sets: Array.from({ length: sets }, (_, k) => ({
        position: k,
        reps: 10,
        loadKg: "50.00",
        rir: null,
        durationS: null,
        warmup: false,
        side: null,
        done: true,
        startedAt: null,
        endedAt: null,
      })) as unknown as DayItem["sets"],
    });
  it("begun and not finished: in progress, only the exercises with sets", () => {
    const s = item("session", {
      status: "planned",
      children: [ex("Lat pulldown", 2), ex("Pulley row", 0), ex("Preacher curl", 0)],
    });
    expect(isRunning(s)).toBe(true);
    const box = present(s);
    expect(box.pills?.map((p) => p.t)).toContain("in corso");
    expect(box.members?.map((m) => m.title)).toEqual(["Lat pulldown"]);
  });
  it("planned and not begun: not in progress, no strip of planned exercises", () => {
    const s = item("session", { status: "planned", children: [ex("Lat pulldown", 0)] });
    expect(isRunning(s)).toBe(false);
    expect(present(s).members).toEqual([]);
  });
});
