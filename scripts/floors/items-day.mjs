// The ledger's items, how each is called: Oggi, the add's forms, a voce's form, the Piano, the
// Profilo, Come valutiamo. Arguments come from the copy by a query (items-objects.mjs).
import { firstMonth, usualDay } from "./band.mjs";
import { live } from "./items-objects.mjs";
import { formData } from "./wire.mjs";

const APP = "action:shells/web/src/app/(app)/";
const TODAY_PAGE = "oggi/[[...day]]/actions.ts#";
const DAY = "/oggi";
const NEW = { errors: {}, values: {}, n: 0 };
const act = (path, asked, call, more = {}) => ({
  id: APP + path,
  kind: "action",
  asked,
  call,
  ...more,
});
const from = (page, args) => ({ from: page, args });
const some = (g) =>
  g.value !== null && g.value !== undefined && g.value !== false && !g.value?.refused;
const FOOD = live(
  "food",
  "and exists (select 1 from entry_lines l where l.item_id = i.id)",
);
const RECIPE = live(
  "recipe",
  "and exists (select 1 from entries e where e.item_id = i.id)",
);

/** Today's entries of a kind (the copy's last day), the fullest first. */
const entry = (kind, more = "") =>
  `select e.id, e.day::text as day, e.item_id as item, extract(hour from e.start_at)::int as h from entries e
   where e.kind = '${kind}' and e.deleted_at is null and e.status = 'done' and e.parent_id is null ${more}
   order by e.day desc nulls last, (select count(*) from entry_lines l where l.entry_id = e.id) desc, e.id`;
const LINES = `select l.id, l.entry_id as entry, l.quantity from entry_lines l join entries e on e.id = l.entry_id
   where e.kind = 'meal' and e.deleted_at is null and e.day = $1 and l.item_id is not null order by e.id, l.position`;
const run = (c, path, page, args) => c.app.act(APP + path, page, args);
const at = (h, m) => String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
const REPEAT = "oggi/[[...day]]/repeat-actions.ts#";
const DAILY = { days: [1, 2, 3, 4, 5, 6, 7], at: { minute: 480 } };
/** A command as the screen asks it: an id of its own, none before it lost. */
const asked = () => ({ id: crypto.randomUUID(), lost: [] });
/** A dock's tap as the screen asks it: its entry's id made there. */
const tap = () => ({ id: crypto.randomUUID(), drawnToday: true });
/** A pasto of the last day repeated through the app: its id, what is read and stopped. */
const repeated = async (c, i) => {
  const { id } = await c.one(entry("meal"), i);
  await run(c, REPEAT + "saveEntryRepeat", DAY, [id, DAILY, false, asked()]);
  return id;
};
const tomorrow = (c) => new Date(Date.parse(c.today) + 864e5).toISOString().slice(0, 10);
/** A food with a dose of its own, made through the app: his copy has none marked. */
const dosed = async (c, i) => {
  await run(
    c,
    "[area]/[type]/[id]/food-actions.ts#newIntake",
    "/cibo/elenco?vista=assunzioni",
    [`Dose ${i} 5 g`],
  );
  return (await c.one("select id from catalog_items where name = $1", 0, ["Dose " + i]))
    .id;
};

/** A saved pasto of the last day with one ricetta more, made through the app: the voce, that one. */
const twoWays = async (c, i) => {
  const e = await c.one(
    entry(
      "meal",
      `and exists (select 1 from catalog_items d where d.id = e.item_id and d.catalog = 'recipe'
       and d.archived_at is null and d.deleted_at is null)`,
    ),
  );
  const way = await run(
    c,
    "[area]/[type]/[id]/kin-actions.ts#wayAdd",
    "/cibo/elenco?vista=pasti",
    [e.item, "Ricetta " + i, e.item],
  );
  return { meal: e.id, way: way.value.made };
};

const day = [
  act(
    TODAY_PAGE + "addLine",
    "a cibo added to today's fullest pasto (/oggi)",
    async (c, i) =>
      from(DAY, [(await c.one(entry("meal"))).id, (await c.one(FOOD, i)).id, 50 + i]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "removeLine",
    "a riga of today taken out (/oggi)",
    async (c, i) => {
      const l = await c.one(LINES, i, [c.today]);
      return from(DAY, [l.entry, l.id]);
    },
    { ok: some },
  ),
  act(
    TODAY_PAGE + "setLineBrand",
    "a riga on one of its cibo's brands (/oggi)",
    async (c, i) => {
      const l = await c.one(
        `select l.id, l.entry_id as entry, l.item_id as food, p.id as product from entry_lines l
      join entries e on e.id = l.entry_id and e.kind = 'meal' and e.deleted_at is null
      join catalog_items p on p.parent_id = l.item_id and p.catalog = 'product' and p.deleted_at is null and p.archived_at is null and p.id is distinct from l.product_id
      where e.day = (select max(day) from entries x join entry_lines y on y.entry_id = x.id join catalog_items z on z.parent_id = y.item_id and z.catalog = 'product' and z.archived_at is null and z.deleted_at is null and z.id is distinct from y.product_id where x.kind = 'meal' and x.deleted_at is null)
      order by l.id, p.id`,
        i,
      );
      const { day: d } = await c.one(
        "select day::text as day from entries where id = $1",
        0,
        [l.entry],
      );
      return from("/oggi/" + d, [l.entry, l.id, `${l.food}:${l.product}`, null, null]);
    },
    { ok: some },
  ),
  act(
    TODAY_PAGE + "setWay",
    "a pasto of the last day on another of its dish's ricette (/oggi)",
    async (c, i, { meal, way }) => from(DAY, [meal, way]),
    { setup: twoWays, ok: some },
  ),
  act(
    TODAY_PAGE + "entryBand",
    "the usual hours of a pasto (/oggi)",
    async (c, i) => from(DAY, [(await c.one(entry("meal"), i)).id, "time"]),
    { reads: true, ok: (g) => Array.isArray(g.value) },
  ),
  act(
    TODAY_PAGE + "logIntake",
    "an assunzione logged today (/oggi)",
    (c, i, id) => from(DAY, [c.today, id]),
    { setup: dosed, ok: some },
  ),
  act(
    TODAY_PAGE + "logNow",
    "a saved pasto logged now (/cibo/elenco?vista=pasti)",
    async (c, i) =>
      from("/cibo/elenco?vista=pasti", ["item:" + (await c.one(RECIPE, i)).id]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "logPick",
    "a saved pasto logged today at an hour (/oggi)",
    async (c, i) => from(DAY, ["item:" + (await c.one(RECIPE, i)).id, c.today, 720 + i]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "makeEstimate",
    "a stima of only its name, today (/oggi)",
    (c, i) => from(DAY, ["Misura " + i, c.today, 720 + i]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "removeEntry",
    "a pasto of today deleted (/oggi)",
    async (c, i) =>
      from(DAY, [(await c.one(entry("meal", `and e.day = '${c.today}'`), i)).id]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "removePlanned",
    "a planned pasto deleted (/oggi/[tomorrow])",
    (c, i, id) => from("/oggi/" + tomorrow(c), [[id]]),
    {
      setup: async (c, i) =>
        (
          await run(c, TODAY_PAGE + "logPick", DAY, [
            "item:" + (await c.one(RECIPE, i)).id,
            tomorrow(c),
            720 + i,
          ])
        ).value.id,
      ok: (g) => g.value?.gone?.length === 1,
    },
  ),
  act(
    TODAY_PAGE + "revertChange",
    "a pasto's logging undone (/oggi)",
    (c, i, token) => from(DAY, [token]),
    {
      setup: async (c, i) =>
        (
          await run(c, TODAY_PAGE + "logPick", DAY, [
            "item:" + (await c.one(RECIPE, i)).id,
            c.today,
            720 + i,
          ])
        ).value.undo,
      ok: (g) => g.value === true,
    },
  ),
  act(
    TODAY_PAGE + "saveDockPins",
    "the dock's things and step (/oggi)",
    (c, i) =>
      from(DAY, [
        { pins: ["water", "steps"], off: [], step: { steps: 100 * (i + 1), water: 250 } },
      ]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "saveEntryChoice",
    "a weigh-in's «a digiuno» (/oggi)",
    async (c) => {
      const e = await c.one(entry("weigh_in"));
      const [was] = await c.q(
        "select bool from entry_values where entry_id = $1 and field = 'fasted'",
        [e.id],
      );
      return from(DAY, [e.id, "fasted", !was?.bool]);
    },
    { ok: some },
  ),
  act(
    TODAY_PAGE + "saveEntryNote",
    "a pasto's note (/oggi)",
    async (c, i) => from(DAY, [(await c.one(entry("meal"))).id, "misura " + i]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "saveEntryNum",
    "today's weight (/oggi)",
    async (c, i) =>
      from(DAY, [(await c.one(entry("weigh_in"))).id, "weightKg", 70 + i / 10]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "saveToLibrary",
    "a pasto's foods as a saved pasto (/oggi/[day])",
    async (c, i) => {
      const e = await c.one(
        entry(
          "meal",
          "and e.item_id is null and (select count(*) from entry_lines l where l.entry_id = e.id and l.item_id is not null) > 1",
        ),
        i,
      );
      return from("/oggi/" + e.day, [e.id]);
    },
    { ok: (g) => g.value?.ok },
  ),
  act(
    REPEAT + "readEntryRepeat",
    "how a pasto repeats, its panel opened (/oggi)",
    (c, i, id) => from(DAY, [id]),
    { reads: true, setup: repeated, ok: some },
  ),
  act(
    REPEAT + "saveEntryRepeat",
    "a pasto repeated every day (/oggi)",
    async (c, i) =>
      from(DAY, [(await c.one(entry("meal"), i)).id, DAILY, false, asked()]),
    { ok: some },
  ),
  act(
    REPEAT + "stopEntryRepeat",
    "a pasto no longer repeated (/oggi)",
    (c, i, id) => from(DAY, [id, asked()]),
    { setup: repeated, ok: some },
  ),
  act(
    REPEAT + "skipRepeat",
    "tomorrow's row that a repeat fills, taken out (/oggi/<tomorrow>)",
    (c, i, block) => from(DAY + "/" + tomorrow(c), [block, tomorrow(c), asked()]),
    {
      setup: async (c, i) => {
        const id = await repeated(c, i);
        const at = await c.one("select block_id from entries where id = $1", 0, [id]);
        return at.block_id;
      },
      ok: some,
    },
  ),
  act(
    TODAY_PAGE + "addWater",
    "250 ml of water today (/oggi)",
    (c) => from(DAY, [c.today, 250, tap()]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "logSteps",
    "today's steps typed (/oggi)",
    (c, i) => from(DAY, [c.today, 5000 + i, tap()]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "sayDay",
    "today said roughly, a range (/oggi)",
    (c, i) => from(DAY, [c.today, { low: 1500 + i, high: 2000 + i }, asked()]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "changeStatus",
    "a pasto of today back to planned (/oggi)",
    async (c, i) =>
      from(DAY, [
        (await c.one(entry("meal", `and e.day = '${c.today}'`), i)).id,
        "planned",
      ]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "setLineQuantity",
    "a riga's quantity, today (/oggi)",
    async (c, i) => {
      const l = await c.one(LINES, i, [c.today]);
      return from(DAY, [l.entry, l.id, Number(l.quantity) + 1 + i]);
    },
    { ok: some },
  ),
  act(
    TODAY_PAGE + "setTime",
    "a pasto of today at another hour (/oggi)",
    async (c, i) =>
      from(DAY, [(await c.one(entry("meal", `and e.day = '${c.today}'`))).id, 601 + i]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "setDrinkMl",
    "a water's ml (/oggi)",
    async (c, i) => from(DAY, [(await c.one(entry("water"))).id, 260 + i]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "setEnd",
    "a sleep's end (/oggi)",
    async (c, i) => from(DAY, [(await c.one(entry("sleep"))).id, "end", 470 + i]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "setServings",
    "a pasto's servings (/oggi)",
    async (c, i) => from(DAY, [(await c.one(entry("meal"))).id, `1.${i + 10}`]),
    { ok: some },
  ),
  act(
    TODAY_PAGE + "swapTime",
    "a confirmed pasto put on its planned hour (/oggi)",
    async (c) =>
      from(DAY, [
        (
          await c.one(
            entry(
              "meal",
              "and exists (select 1 from entry_values v where v.entry_id = e.id and v.field = 'plannedStart') and e.day = '" +
                c.today +
                "'",
            ),
          )
        ).id,
      ]),
    {
      setup: async (c, i) => {
        // planned for later today, then confirmed now: its planned hour is kept beside
        const { value } = await run(c, TODAY_PAGE + "logPick", DAY, [
          "item:" + (await c.one(RECIPE, i)).id,
          c.today,
          1390 + i,
        ]);
        await run(c, TODAY_PAGE + "changeStatus", DAY, [value.id, "done"]);
        return value.id;
      },
      ok: some,
    },
  ),
];

const PLAN = "oggi/[[...day]]/plan-actions.ts#";
const cycle = async (c) => (await c.one(live("cycle"))).id;
const plan = [
  act(
    PLAN + "skipStep",
    "today's step of a ciclo skipped (/oggi/ciclo/[id])",
    async (c) => {
      const id = await cycle(c);
      return from("/oggi/ciclo/" + id, [c.today, id, true]);
    },
  ),
  act(
    PLAN + "chooseStep",
    "another step of a ciclo for today (/oggi/ciclo/[id])",
    async (c, i) => {
      const id = await cycle(c);
      return from("/oggi/ciclo/" + id, [c.today, id, i % 3]);
    },
  ),
  act(
    PLAN + "moveStep",
    "today's step at another hour (/oggi/ciclo/[id])",
    async (c, i) => {
      const id = await cycle(c);
      return from("/oggi/ciclo/" + id, [c.today, id, "step", at(10, i)]);
    },
  ),
  act(
    "oggi/andamento/obiettivi/nuovo/actions.ts#saveGoal",
    "a new goal of steps (/oggi/andamento/obiettivi/nuovo)",
    (c, i) =>
      from("/oggi/andamento/obiettivi/nuovo", [
        NEW,
        formData({ kind: "steps", value: 7000 + i, by: "", weekdays: "" }),
      ]),
  ),
  act(
    "oggi/andamento/come-valutiamo/actions.ts#saveWeightsForm",
    "a model's weights (/oggi/andamento/come-valutiamo?modello=sleep)",
    async (c, i) =>
      from("/oggi/andamento/come-valutiamo?modello=sleep", [
        "sleep",
        formData(await weights(i)),
      ]),
  ),
  act(
    "oggi/andamento/come-valutiamo/actions.ts#resetWeights",
    "a model's weights back to the standard (/oggi/andamento/come-valutiamo?modello=sleep)",
    () => from("/oggi/andamento/come-valutiamo?modello=sleep", ["sleep"]),
    {
      setup: async (c, i) =>
        run(
          c,
          "oggi/andamento/come-valutiamo/actions.ts#saveWeightsForm",
          "/oggi/andamento/come-valutiamo?modello=sleep",
          ["sleep", formData(await weights(i))],
        ),
    },
  ),
];
const weights = async (i) => ({
  duration: 40 + i,
  regularity: 30,
  quality: 30,
  timing: 20,
  time: 20,
});

const SPEND = "aggiungi/spesa/actions.ts#";
const spent = (c, i) =>
  formData({
    day: c.today,
    amount: `${10 + i},50`,
    direction: "out",
    category: "",
    shop: "",
    method: "card",
    start: at(12, i),
    note: "",
  });
const MOVED =
  "select e.id, e.day::text as day from entries e where e.kind = 'movement' and e.deleted_at is null order by e.day desc, e.id";
const add = [
  act(
    "aggiungi/pasto/actions.ts#saveMeal",
    "a pasto of three foods today (/aggiungi/pasto)",
    async (c, i) => {
      const three = (await c.q(FOOD)).slice(i, i + 3);
      return from("/aggiungi/pasto", [
        { ...NEW, lines: [] },
        formData({
          day: c.today,
          status: "done",
          start: at(13, i),
          role: "",
          servings: "1",
          note: "",
          recipe: "",
          lines: JSON.stringify(three.map((f) => ({ key: f.id, quantity: "100" }))),
        }),
      ]);
    },
  ),
  act(SPEND + "saveMovement", "a spesa today (/aggiungi/spesa)", (c, i) =>
    from("/aggiungi/spesa", [NEW, spent(c, i)]),
  ),
  act(SPEND + "changeMovement", "a spesa's amount (/voce/[id])", async (c, i) => {
    const m = await c.one(MOVED);
    const data = spent(c, i);
    data.set("day", m.day);
    return from("/voce/" + m.id, [m.id, NEW, data]);
  }),
  act(SPEND + "removeMovement", "a spesa deleted (/voce/[id])", async (c) => {
    const m = await c.one(MOVED);
    return from("/voce/" + m.id, [m.id, m.day]);
  }),
  act(
    "voce/[id]/actions.ts#updateMeal",
    "a pasto's grams in its form (/voce/[id])",
    async (c, i) => {
      const e = await c.one(
        entry(
          "meal",
          "and exists (select 1 from entry_lines l where l.entry_id = e.id and l.item_id is not null)",
        ),
      );
      const lines = await c.q(
        "select id, quantity from entry_lines where entry_id = $1 order by position",
        [e.id],
      );
      return from("/voce/" + e.id, [
        e.id,
        { ...NEW, lines: [] },
        formData({
          status: "done",
          start: at(13, i),
          role: "lunch",
          servings: "1",
          note: "",
          recipe: e.item ?? "",
          lines: JSON.stringify(
            lines.map((l) => ({
              key: "line:" + l.id,
              quantity: String(Number(l.quantity) + 1 + i),
            })),
          ),
        }),
      ]);
    },
  ),
  act(
    "voce/[id]/actions.ts#updateSheet",
    "a weigh-in's form (/voce/[id])",
    async (c, i) => {
      const e = await c.one(entry("weigh_in"));
      return from("/voce/" + e.id, [
        e.id,
        NEW,
        formData({ status: "done", start: "08:00", "v.weightKg": 70 + i / 10, note: "" }),
      ]);
    },
  ),
];

// The band's facts (W-233): on the app opened with the switch on (app.mjs, serve.mjs). A run with
// nothing new asks nothing, so it has no case here: `features/band/run.test.ts` counts it.
const BAND = "band-actions.ts#putBand";
const me = async (c) => (await c.one('select id from "user"')).id;
const taken = { ok: (g) => g.value?.is === "ok", bandOn: true };
const band = [
  act(
    BAND,
    "a first month of the band's",
    async (c) => from(DAY, [await firstMonth(await me(c), Date.parse(c.now()))]),
    { ...taken, case: "month" },
  ),
  act(
    BAND,
    "a usual day of the band's, the month there",
    async (_c, _i, facts) => from(DAY, [facts]),
    {
      ...taken,
      case: "day",
      setup: async (c) => {
        const { had, sent } = await usualDay(await me(c), Date.parse(c.now()));
        const put = await run(c, BAND, DAY, [had]);
        if (put.value?.is !== "ok") throw new Error("the month was not taken");
        return sent;
      },
    },
  ),
];

const OWN = "profilo/actions.ts#";
const saved = (g) => g.value?.saved === true;
const own = [
  act(
    OWN + "saveSettingsForm",
    "his body and day (/profilo)",
    async (c, i) => {
      const s = await c.one(
        "select sex, birth_year as y, height_cm as h, timezone as tz, day_boundary_min as b from settings",
      );
      return from("/profilo", [
        { ...NEW, saved: false },
        formData({
          sex: s.sex ?? "male",
          birthYear: s.y ?? 1990,
          heightCm: Number(s.h ?? 170),
          timeZone: s.tz,
          boundary: at(Math.floor(s.b / 60), s.b % 60),
          slackMin: 31 + i,
          pastPlanned: "unconfirmed",
        }),
      ]);
    },
    { ok: saved },
  ),
  act(
    OWN + "saveUseRuleForm",
    "his numbers of «preferito» (/profilo)",
    (c, i) =>
      from("/profilo", [
        { ...NEW, saved: false },
        formData({ top: 6 + i, days: 28, neverDays: 30, rareUses: 2, rareDays: 60 }),
      ]),
    { ok: saved },
  ),
  act(
    OWN + "saveRackForm",
    "his dumbbells (/profilo)",
    (c, i) =>
      from("/profilo", [
        { ...NEW, saved: false },
        formData({ rack: `2–10 12,5 ${15 + i}` }),
      ]),
    { ok: saved },
  ),
  act(OWN + "savePlaceForm", "his city; the stand-in answers (/profilo)", (c, i) =>
    from("/profilo", [formData({ city: "Misura " + i })]),
  ),
  act(
    "profilo/cestino/actions.ts#restoreFromTrash",
    "a pasto taken back (/profilo/cestino)",
    async (c, i) =>
      from("/profilo/cestino", [
        (
          await c.one(
            "select id from entries where kind = 'meal' and parent_id is null and deleted_at is not null order by deleted_at desc, id",
            i,
          )
        ).id,
      ]),
  ),
];

export default { day, plan, add, own, band };
