/**
 * The made-up account of the conformity check (VIS-111): a month of one invented person, so the
 * pages are measured full, detail pages included. Every name and number here is invented: never
 * the user's data, never an export (the repo is public). The same rows at every run: fixed ids
 * and one fixed day, which the server's clock (`scripts/floors/serve.mjs`, `FLOORS_NOW`) and the
 * browser's stand at. Run before the server opens the folder:
 *
 *   npx tsx e2e/made-up.ts <pglite folder>
 */
import { mkdirSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { hashPassword } from "better-auth/crypto";
import { sql } from "drizzle-orm";
import { createLocalDb } from "../packages/core/src/db/client";
import * as s from "../packages/core/src/db/schema";
import { buildUserKind } from "../packages/core/src/kinds/user";
import { idOf as id, MADE_UP, NOW, TODAY } from "./places";

const dir = process.argv[2];
if (!dir || process.env.DATABASE_URL)
  throw new Error("usage: made-up.ts <pglite folder>");
rmSync(dir, { recursive: true, force: true });
mkdirSync(dirname(dir), { recursive: true });
const db = await createLocalDb(dir);
const userId = id("user");
await db.insert(s.user).values({ id: userId, name: "Prova", email: MADE_UP.email });
await db.insert(s.account).values({
  accountId: userId,
  providerId: "credential",
  userId,
  password: await hashPassword(MADE_UP.password),
  updatedAt: new Date(NOW),
});
await db.insert(s.settings).values({
  userId,
  sex: "female",
  birthYear: 1990,
  heightCm: "170",
  prefs: { place: { name: "Bologna", latitude: 44.5, longitude: 11.3 } },
});

type Values = Record<string, string | number | boolean>;
const typed = (values: Values) =>
  Object.entries(values).map(([field, v]) => ({
    userId,
    field,
    ...(typeof v === "number"
      ? { num: String(v) }
      : typeof v === "boolean"
        ? { bool: v }
        : { text: v }),
  }));
/** A thing of the catalog; its id is its name's. */
async function thing(
  catalog: string,
  name: string,
  values: Values = {},
  more: Partial<typeof s.catalogItems.$inferInsert> = {},
) {
  const itemId = id(catalog + name);
  await db.insert(s.catalogItems).values({ id: itemId, userId, catalog, name, ...more });
  const rows = typed(values).map((v) => ({ ...v, itemId }));
  if (rows.length) await db.insert(s.catalogValues).values(rows);
  return itemId;
}
const parts = (itemId: string, of: [string, number | null][]) =>
  db.insert(s.catalogParts).values(
    of.map(([partItemId, n], position) => ({
      userId,
      itemId,
      position,
      partItemId,
      quantity: n === null ? null : String(n),
      unit: n === null ? null : "g",
    })),
  );

// — the things
const label = (
  kcal: number,
  protein: number,
  carbs: number,
  fat: number,
  more: Values = {},
) => ({
  unit: "g",
  kcal,
  protein,
  carbs,
  fat,
  sugars: Math.round(carbs / 5),
  saturatedFat: Math.round(fat / 4),
  fibre: 3,
  salt: 0.2,
  nova: 1,
  ...more,
});
const FOODS: [string, Values][] = [
  ["Riso basmati", label(350, 8, 77, 1, { group: "grains", start: "dry" })],
  ["Petto di pollo", label(110, 23, 0, 2, { group: "meat", start: "raw" })],
  ["Yogurt greco intero", label(95, 9, 4, 5, { group: "dairy", cents: 60 })],
  ["Fiocchi d’avena", label(370, 13, 59, 7, { group: "grains" })],
  ["Zucchine", label(17, 1, 3, 0, { group: "veg", edible: 88 })],
  ["Mela", label(52, 0, 14, 0, { group: "fruit", edible: 85 })],
  ["Olio extravergine di oliva", label(884, 0, 0, 100, { group: "oils" })],
  ["Mandorle", label(600, 21, 10, 50, { group: "nuts" })],
  ["Passata di pomodoro", label(35, 1.5, 6, 0.2, { group: "veg" })],
  ["Passata di pomodoro (Orto)", label(36, 1.5, 6, 0.2, { group: "veg" })],
];
const food: Record<string, string> = {};
for (const [name, values] of FOODS) food[name] = await thing("food", name, values);
const macros = Object.fromEntries(FOODS);
const creatine = await thing("food", "Creatina monoidrato", {
  unit: "g",
  creatine: 100,
  intake: true,
  dose: 5,
  doseName: "misurino",
});
const yogurt = "Yogurt greco intero";
const brand = await thing("product", "Orto", label(97, 9, 4, 5), {
  parentId: food[yogurt]!,
});
const pack = await thing("format", "500 g", { size: 500 }, { parentId: brand });
for (const [day, cents] of [
  ["2026-11-20", 289],
  ["2026-12-10", 319],
] as const)
  await db.insert(s.priceObservations).values({
    userId,
    formatId: pack,
    day,
    cents,
    packageQty: "500",
    unit: "g",
    source: "manual",
    shop: "Mercato",
  });
const porridge = await thing("recipe", "Porridge alla mela");
const oats: [string, number][] = [
  [food["Fiocchi d’avena"]!, 60],
  [food[yogurt]!, 150],
  [food["Mela"]!, 120],
];
await parts(porridge, oats);
const porridgeNuts = await thing(
  "recipe_way",
  "Con le mandorle",
  {},
  { parentId: porridge },
);
await parts(porridgeNuts, [...oats, [food["Mandorle"]!, 20]]);
const bowl = await thing("recipe", "Riso, pollo e zucchine");
const rice: [string, number][] = [
  [food["Riso basmati"]!, 80],
  [food["Petto di pollo"]!, 150],
  [food["Zucchine"]!, 200],
  [food["Olio extravergine di oliva"]!, 10],
];
await parts(bowl, rice);

const exercise = (
  name: string,
  pattern: string,
  muscleGroups: string,
  equipment: string,
) =>
  thing("exercise", name, {
    pattern,
    muscleGroups,
    equipment,
    restS: 120,
    loadStepKg: 2.5,
  });
const bench = await exercise(
  "Panca piana con bilanciere",
  "horizontal_push",
  "chest,triceps",
  "barbell",
);
const squat = await exercise("Squat", "squat", "quads,glutes", "barbell");
const row = await exercise(
  "Rematore con manubrio",
  "horizontal_pull",
  "back,biceps",
  "dumbbell",
);
await thing("exercise", "Tapis roulant", { pattern: "treadmill", muscleGroups: "quads" });
const whole = await thing("routine", "Total body");
await parts(
  whole,
  [bench, squat, row].map((x) => [x, null]),
);
const upper = await thing("routine", "Parte alta");
await parts(
  upper,
  [bench, row].map((x) => [x, null]),
);
const route = await thing("route", "Casa – ufficio", {
  mode: "walk",
  distanceKm: 2.4,
  durationMin: 30,
  walkingM: 2400,
});
const groceries = await thing("money_category", "Alimentari");
await thing("money_category", "Mercato", {}, { parentId: groceries });

const daily = JSON.stringify({ type: "daily" });
const breakfastBlock = await thing("block", "Colazione", {
  area: "Cibo",
  when: "time",
  at: "08:00",
  recurrence: daily,
});
await parts(breakfastBlock, [[porridge, 1]]);
await thing("block", "Acqua del mattino", {
  area: "Cibo",
  when: "wake",
  offsetMin: 10,
  recurrence: daily,
  kind: "water",
  defaults: JSON.stringify({ ml: "250" }),
});
const cycle = await thing("cycle", "Settimana di palestra", {
  advance: "occurrence",
  onSkip: "shift",
  start: "2026-11-16",
});
for (const [position, [name, item]] of (
  [
    ["Total body", whole],
    ["Riposo", null],
    ["Parte alta", upper],
  ] as const
).entries()) {
  const stepId = id("step" + name);
  await db
    .insert(s.cycleSteps)
    .values({ id: stepId, userId, cycleId: cycle, position, label: name });
  if (item)
    await db
      .insert(s.cycleStepItems)
      .values({ userId, stepId, position: 0, itemId: item });
}

const own = buildUserKind(
  {
    name: "Mal di testa",
    family: "body",
    shape: "instant",
    fields: [
      { label: "Intensità", type: "scale" },
      { label: "Durata", type: "duration" },
    ],
  },
  new Set(),
);
if (!own.ok) throw new Error("the tracker: " + JSON.stringify(own.errors));
await db.insert(s.kinds).values({
  ...own.row,
  id: id("kind"),
  userId,
  shape: own.row.shape as "instant",
});
await db.insert(s.goals).values([
  {
    id: id("goal weight"),
    userId,
    metric: { source: "weight" },
    target: "reach",
    value: "64",
    byDate: "2027-03-31",
    sinceDay: "2026-11-20",
  },
  {
    id: id("goal steps"),
    userId,
    metric: { source: "steps", what: "passi", unit: "passi", per: "day", days: null },
    target: "at_least",
    value: "8000",
    sinceDay: "2026-11-20",
  },
]);

// — the days
const instant = (day: string, hm: string) => new Date(`${day}T${hm}:00+01:00`);
type Entry = Partial<typeof s.entries.$inferInsert>;
async function entry(
  kind: string,
  day: string,
  hm: string,
  values: Values = {},
  more: Entry = {},
) {
  const entryId = id(kind + day + hm + (more.itemId ?? ""));
  await db.insert(s.entries).values({
    id: entryId,
    userId,
    kind,
    day,
    status: "done",
    startAt: instant(day, hm),
    ...more,
  });
  const rows = typed(values).map((v) => ({ ...v, entryId }));
  if (rows.length) await db.insert(s.entryValues).values(rows);
  return entryId;
}
const nameOf = new Map(Object.entries(food).map(([name, itemId]) => [itemId, name]));
async function meal(
  day: string,
  hm: string,
  role: string,
  itemId: string | null,
  lines: [string, number][],
  more: Entry = {},
) {
  const entryId = await entry("meal", day, hm, { role }, { itemId, ...more });
  for (const [position, [foodId, grams]] of lines.entries()) {
    const name = nameOf.get(foodId)!;
    const lineId = id(entryId + position);
    await db.insert(s.entryLines).values({
      id: lineId,
      userId,
      entryId,
      position,
      itemId: foodId,
      ...(name === yogurt ? { productId: brand, formatId: pack } : {}),
      name,
      quantity: String(grams),
      unit: "g",
    });
    await db.insert(s.entryLineValues).values(
      typed(macros[name]!)
        .filter((v) => "num" in v)
        .map(({ field, num }) => ({ userId, lineId, field, num: num! })),
    );
  }
}
const back = (n: number) =>
  new Date(Date.parse(TODAY + "T00:00:00Z") - n * 864e5).toISOString().slice(0, 10);

for (let n = 30; n >= 0; n--) {
  const day = back(n);
  const now = n === 0;
  // the day before, 23:10, to 07:05: a night is its morning's
  await entry(
    "sleep",
    day,
    "07:05",
    { quality: 3 + (n % 3) },
    {
      startAt: instant(back(n + 1), n % 4 === 0 ? "23:50" : "23:10"),
      endAt: instant(day, "07:05"),
    },
  );
  if (n % 2 === 0)
    await entry("weigh_in", day, "07:20", { weightKg: 66 + n / 20, fasted: true });
  await meal(day, "08:10", "breakfast", porridge, oats);
  await entry("intake", day, "08:20", { servings: 1 }, { itemId: creatine });
  await entry("water", day, "09:30", { ml: 500 });
  await meal(day, "13:00", "lunch", n % 3 ? bowl : null, rice);
  await entry("water", day, "15:00", { ml: 330 });
  await entry("checkin", day, "15:30", {
    mood: 4,
    energy: 3 + (n % 2),
    stress: 2,
    moment: "evening",
  });
  await meal(day, "16:30", "snack", null, [[food["Mela"]!, 150]]);
  await entry("steps", day, "17:00", { steps: 6000 + ((n * 737) % 5000) });
  await entry("vitals", day, "07:06", { hrRest: 56 + (n % 4), hrMean: 72 });
  if (n % 5 === 0)
    await entry("mal_di_testa", day, "17:10", { intensita: 2, durata: 40 });
  if (n % 3 === 0)
    await entry(
      "trip",
      day,
      "08:40",
      { mode: "walk", distanceKm: 2.4, walkingM: 2400 },
      { endAt: instant(day, "09:10"), itemId: route },
    );
  if (n % 3 === 1 || now) {
    const parentId = await entry(
      "session",
      day,
      "17:20",
      now ? {} : { durationMin: 45, rpe: 7 },
      {
        itemId: whole,
        ...(now ? { status: "planned" } : { endAt: instant(day, "18:05") }),
      },
    );
    for (const [position, itemId] of [bench, squat, row].entries()) {
      const entryId = await entry(
        "session_exercise",
        day,
        "17:2" + position,
        { position },
        {
          parentId,
          itemId,
          startAt: null,
          ...(now ? { status: "planned" } : {}),
        },
      );
      if (now && position) continue;
      for (let set = 0; set < 3; set++) {
        const at = instant(day, "17:2" + position).getTime() + set * 180_000;
        await db.insert(s.trainingSets).values({
          id: id(entryId + set),
          userId,
          entryId,
          position: set,
          reps: 10 - set,
          loadKg: String(30 + position * 10 + Math.floor((30 - n) / 6) * 2.5),
          rir: 2,
          done: !now || set < 2,
          startedAt: new Date(at),
          endedAt: new Date(at + 40_000),
        });
      }
    }
  }
  // TRIAL (redraw): dinners of unlike size, so a usual day has a width; yesterday's as it was
  const size = n > 1 ? 0.6 + ((n * 37) % 10) / 5 : 1;
  const plate = rice.map(([f, g]): [string, number] => [f, Math.round(g * size)]);
  if (!now) await meal(day, "20:15", "dinner", bowl, plate);
}
// TRIAL (redraw): the days closed whole, all but yesterday, the one the pictures close
await db.insert(s.decisions).values(
  Array.from({ length: 29 }, (_, i) => ({
    userId,
    kind: "day_closed" as const,
    day: back(i + 2),
    payload: { state: "complete" },
  })),
);
await meal(TODAY, "20:15", "dinner", bowl, rice, { status: "planned" });
await entry("nap", back(1), "14:30", {}, { endAt: instant(back(1), "14:50") });
await entry("journal", back(1), "21:30", {}, { note: "Una giornata inventata." });
for (const [n, amountCents] of [
  [4, -2350],
  [1, -1890],
] as const) {
  const entryId = await entry("movement", back(n), "18:30");
  await db.insert(s.moneyMovements).values({
    entryId,
    userId,
    amountCents,
    categoryId: groceries,
    shop: "Mercato",
    method: "card",
  });
}
// — the trash: a day's entry and a thing
await entry("water", back(1), "11:11", { ml: 200 }, { deletedAt: new Date(NOW) });
await thing("food", "Riso soffiato", label(380, 7, 85, 1), { deletedAt: new Date(NOW) });

// written «now» by the real clock, after the day the pages stand at
for (const t of ["catalog_items", "entries", "kinds", "goals", "price_observations"])
  await db.execute(sql.raw(`update ${t} set created_at = '2026-11-15T08:00:00Z'`));
for (const t of ["catalog_items", "entries", "kinds"])
  await db.execute(sql.raw(`update ${t} set updated_at = '2026-11-15T08:00:00Z'`));
await db.execute(sql.raw("analyze"));
process.exit(0);
