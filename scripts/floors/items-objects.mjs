// The ledger's items, how each is called: the Library's (objects, cibi, pasti, twins). An
// argument is taken from the copy by a query, never written here: no value of his in this file.
import { formData } from "./wire.mjs";

const DIR = "action:shells/web/src/app/(app)/[area]/[type]/[id]/";
const FOODS = "/cibo/elenco";
const MEALS = "/cibo/elenco?vista=pasti";
const ROUTINES = "/corpo/elenco?vista=schede";
const NEW = { errors: {}, values: {}, n: 0 };
export const live = (catalog, more = "", order = "i.name, i.id") =>
  `select i.id, i.name from catalog_items i where i.catalog = '${catalog}' and i.deleted_at is null and i.archived_at is null ${more} order by ${order}`;
const FREE = "and not exists (select 1 from catalog_parts p where p.part_item_id = i.id)";
const OWN = "and exists (select 1 from entry_lines l where l.item_id = i.id)";
/** A pasto of no ricette: with some, which one is asked first. */
const ONE_WAY = "and not exists (select 1 from catalog_items w where w.parent_id = i.id)";
/** A code that passes the check digit, a different one a call. */
export const code = (i) => {
  const d = String(290000000000 + i);
  const sum = [...d].reduce((a, c, k) => a + Number(c) * (k % 2 ? 3 : 1), 0);
  return d + ((10 - (sum % 10)) % 10);
};
const act = (file, name, asked, call, more = {}) => ({
  id: `${DIR}${file}#${name}`,
  kind: "action",
  asked,
  call,
  ...more,
});
const from = (page, args) => ({ from: page, args });
const yes = (g) => g.value === true;
const made = (g) => g.value !== null && !g.value?.refused;
const said = (g) => g.value?.ok;

const objects = [
  act(
    "actions.ts",
    "objectVerb",
    "a cibo no meal holds, archived (/cibo/elenco)",
    async (c, i) =>
      from(FOODS, ["food", (await c.one(live("food", FREE), i)).id, "archive"]),
    { ok: (g) => g.value?.ok },
  ),
  act(
    "actions.ts",
    "objectEdit",
    "a cibo's kcal per 100 g (/cibo/elenco)",
    async (c, i) =>
      from(FOODS, ["food", (await c.one(live("food", OWN))).id, "kcal", 101 + i]),
    { ok: (g) => g.value?.ok },
  ),
  act(
    "actions.ts",
    "objectMergePreview",
    "two cibi, what would move (/cibo/elenco)",
    async (c, i) =>
      from(FOODS, [
        "food",
        (await c.one(live("food", OWN), i)).id,
        (await c.one(live("food", OWN), i + 9)).id,
      ]),
    { reads: true, ok: (g) => g.value?.length > 0 },
  ),
  act(
    "actions.ts",
    "objectRename",
    "a cibo's name (/cibo/elenco)",
    async (c, i) =>
      from(FOODS, ["food", (await c.one(live("food", OWN), i)).id, "Misura " + i]),
    { ok: said },
  ),
  act(
    "food-view.ts",
    "foodView",
    "a cibo's box opened (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(live("food", OWN), i)).id]),
    { reads: true, ok: made },
  ),
  act(
    "exercise-view.ts",
    "exerciseView",
    "an esercizio's box opened (/corpo/elenco)",
    async (c, i) =>
      from("/corpo/elenco", [
        (
          await c.one(
            live(
              "exercise",
              "and exists (select 1 from entries e where e.item_id = i.id)",
            ),
            i,
          )
        ).id,
      ]),
    { reads: true, ok: made },
  ),
  act(
    "actions.ts",
    "objectMerge",
    "a cibo into another (/cibo/elenco)",
    async (c, i) =>
      from(FOODS, [
        "food",
        (await c.one(live("food", OWN), 9)).id,
        (await c.one(live("food", OWN), i)).id,
      ]),
    { ok: (g) => g.value?.ok },
  ),
  act(
    "actions.ts",
    "objectUndo",
    "a cibo's archiving undone (/cibo/elenco)",
    (c, i, token) => from(FOODS, [token]),
    {
      setup: async (c, i) => {
        const { id } = await c.one(live("food", FREE), i);
        return (
          await c.app.act(`${DIR}actions.ts#objectVerb`, FOODS, ["food", id, "archive"])
        ).value.undo;
      },
      ok: (g) => g.value?.ok,
    },
  ),
  act(
    "actions.ts",
    "objectCreate",
    "a new ciclo, then its steps' page (/oggi/ciclo/nuovo)",
    (c, i) =>
      from("/oggi/ciclo/nuovo", [
        "cycle",
        "componi",
        NEW,
        formData({
          name: "Misura " + i,
          advance: "occurrence",
          onSkip: "shift",
          start: c.today,
        }),
      ]),
  ),
  act(
    "block-actions.ts",
    "saveBlockWhat",
    "a blocco's «che cosa» (/oggi/blocco/[id]/componi)",
    async (c, i) => {
      const { id } = await c.one(live("block"));
      const food = await c.one(live("recipe"), i);
      return from(`/oggi/blocco/${id}/componi`, [
        id,
        {},
        { errors: {}, lines: [], n: 0 },
        formData({ "line.0.key": food.id, "line.0": 1 + i }),
      ]);
    },
  ),
  act(
    "cycle-actions.ts",
    "saveCycleSteps",
    "a ciclo's steps and one more (/oggi/ciclo/[id]/componi)",
    async (c, i) => {
      const { id } = await c.one(live("cycle"));
      const steps = await c.q(
        "select id from cycle_steps where cycle_id = $1 order by position",
        [id],
      );
      const block = await c.one(live("block"), i);
      const keys = [...steps.map((s) => s.id), "new.0." + block.id];
      return from(`/oggi/ciclo/${id}/componi`, [
        id,
        { errors: {}, lines: [], n: 0 },
        formData(Object.fromEntries(keys.map((k, n) => [`line.${n}.key`, k]))),
      ]);
    },
  ),
  act(
    "exercise-actions.ts",
    "newExercise",
    "an esercizio of only its name (/corpo/elenco)",
    (c, i) => from("/corpo/elenco", ["Misura " + i]),
    { ok: made },
  ),
  act(
    "route-actions.ts",
    "newRoute",
    "a percorso of only its name (/corpo/elenco?vista=percorsi)",
    (c, i) => from("/corpo/elenco?vista=percorsi", ["Misura " + i]),
    { ok: made },
  ),
  act(
    "food-actions.ts",
    "newIntake",
    "an assunzione of its name and dose (/cibo/elenco?vista=assunzioni)",
    (c, i) => from("/cibo/elenco?vista=assunzioni", [`Misura ${i} 5 g`]),
    { ok: made },
  ),
  act(
    "routine-actions.ts",
    "newRoutine",
    "a scheda of only its name (/corpo/elenco?vista=schede)",
    (c, i) => from(ROUTINES, ["Misura " + i]),
    { ok: made },
  ),
  act(
    "routine-actions.ts",
    "routineExercise",
    "a scheda's exercise moved to the first place (/corpo/elenco?vista=schede)",
    async (c, i) => {
      const r = await c.one(
        "select p.item_id id, p.part_item_id exercise from catalog_parts p join catalog_items i on i.id = p.item_id join catalog_items e on e.id = p.part_item_id where i.catalog = 'routine' and i.deleted_at is null and i.archived_at is null and e.deleted_at is null and e.archived_at is null and p.position > 0 order by i.name, p.position",
        i,
      );
      return from(ROUTINES, [r.id, r.exercise, 1]);
    },
    { ok: said },
  ),
  act(
    "routine-view.ts",
    "routineOffers",
    "the exercises a scheda's add offers (/corpo/elenco?vista=schede)",
    () => from(ROUTINES, []),
    { reads: true, ok: (g) => g.value?.length > 0 },
  ),
  act(
    "routine-view.ts",
    "routineView",
    "a scheda's last session as its box draws it (/corpo/elenco?vista=schede)",
    async (c, i) => from(ROUTINES, [(await c.one(live("routine"), i)).id]),
    { reads: true, ok: made },
  ),
  act(
    "thing-days.ts",
    "thingDays",
    "a scheda's days as its box opens (/corpo/elenco?vista=schede)",
    async (c, i) => from(ROUTINES, [(await c.one(live("routine"), i)).id, "open"]),
    { reads: true, ok: made },
  ),
  act(
    "thing-days.ts",
    "thingDays",
    "a cibo's days as its box opens (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(live("food", OWN), i)).id, "open"]),
    { case: "cibo", reads: true, ok: made },
  ),
  act(
    "thing-days.ts",
    "thingDays",
    "a pasto's days as its box opens (/cibo/elenco?vista=pasti)",
    async (c, i) => from(MEALS, [(await c.one(live("recipe"), i)).id, "open"]),
    { case: "pasto", reads: true, ok: made },
  ),
  ...[
    ["a scheda", ROUTINES, live("routine"), {}],
    ["a cibo", FOODS, live("food", OWN), { case: "cibo" }],
    ["a pasto", MEALS, live("recipe", ONE_WAY), { case: "pasto" }],
  ].map(([what, page, things, more]) =>
    act(
      "thing-days.ts",
      "thingDayAct",
      `${what} planned on a day to come (${page})`,
      async (c, i) => {
        const { id } = await c.one(things, i);
        // no repeat, no ciclo's turn of it that day
        await c.q("delete from cycle_steps");
        const day = new Date(Date.parse(c.today) + 5 * 86_400_000)
          .toISOString()
          .slice(0, 10);
        const by = { id: crypto.randomUUID(), lost: [] };
        const put = { do: "put", minute: 1080 };
        return from(page, [id, { day, part: null, act: put, by }]);
      },
      { ...more, ok: said },
    ),
  ),
  act(
    "routine-actions.ts",
    "saveRoutine",
    "a scheda's exercises, two of them swapped (/corpo/scheda/[id]/componi)",
    async (c, i) => {
      const r = await c.one(
        live(
          "routine",
          "and (select count(*) from catalog_parts p where p.item_id = i.id) > 3",
        ),
        i,
      );
      const parts = (
        await c.q(
          "select part_item_id as id from catalog_parts where item_id = $1 order by position",
          [r.id],
        )
      ).map((p) => p.id);
      [parts[0], parts[1]] = [parts[1], parts[0]];
      return from(`/corpo/scheda/${r.id}/componi`, [
        { id: r.id },
        { errors: {}, name: "", order: [], n: 0 },
        formData({
          name: r.name,
          ...Object.fromEntries(parts.map((p, n) => [`line.${n}.key`, p])),
        }),
      ]);
    },
  ),
  act(
    "tracker-actions.ts",
    "createTracker",
    "a new tracker of one field (/oggi/tracker/nuovo)",
    (c, i) =>
      from("/oggi/tracker/nuovo", [
        { errors: {}, n: 0 },
        formData({
          name: "Misura " + "abcdefghijk"[i],
          family: "habit",
          shape: "instant",
          fields: JSON.stringify([{ label: "Quanto", type: "number" }]),
        }),
      ]),
  ),
];

const LABEL = {
  kcal: 200,
  protein: 10,
  carbs: 20,
  sugars: 5,
  fat: 5,
  saturatedFat: 1,
  fibre: 3,
  salt: 0.5,
  nova: 1,
};
const BRANDED = `select i.id, i.name, p.id as product, f.id as format from catalog_items i
  join catalog_items p on p.parent_id = i.id and p.catalog = 'product' and p.deleted_at is null and p.archived_at is null
  join catalog_items f on f.parent_id = p.id and f.catalog = 'format' and f.deleted_at is null and f.archived_at is null
  join catalog_values v on v.item_id = f.id and v.field = 'size'
  where i.catalog = 'food' and i.deleted_at is null and i.archived_at is null order by i.name, p.id, f.id`;
const foods = [
  act(
    "food-actions.ts",
    "saveFood",
    "a new cibo, its label typed (/cibo/cibo/nuovo)",
    (c, i) =>
      from("/cibo/cibo/nuovo", [
        null,
        NEW,
        formData({
          name: "Misura " + i,
          brand: "Marca " + i,
          unit: "g",
          packageSize: 500,
          twinOk: "yes",
          ...LABEL,
          kcal: 200 + i,
        }),
      ]),
  ),
  act(
    "food-actions.ts",
    "saveProduct",
    "a new brand of a cibo, its label typed (/cibo/prodotto/nuovo?di=)",
    async (c, i) => {
      const { id } = await c.one(live("food", OWN), i);
      return from("/cibo/prodotto/nuovo?di=" + id, [
        id,
        NEW,
        formData({
          name: "Marca misura " + i,
          unit: "g",
          packageSize: 500,
          ...LABEL,
          kcal: 200 + i,
        }),
      ]);
    },
  ),
  act(
    "food-actions.ts",
    "addBrand",
    "a brand from his most used (/cibo/elenco)",
    async (c, i) => {
      const b = await c.one(BRANDED, i);
      return from(FOODS, [b.id, "Marca misura " + i, b.product]);
    },
    { ok: (g) => g.value === null },
  ),
  act(
    "food-actions.ts",
    "addPack",
    "a pack of a brand (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(BRANDED, i)).product, 1111 + i, "g"]),
    { ok: (g) => g.value === null },
  ),
  act(
    "food-actions.ts",
    "setPack",
    "a pack's size (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(BRANDED, i)).format, 1111 + i, "g"]),
    { ok: said },
  ),
  act(
    "food-actions.ts",
    "packPrice",
    "a pack's price today (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(BRANDED, i)).format, 1.11 + i]),
    { ok: made },
  ),
  act(
    "food-actions.ts",
    "estimateSet",
    "a cibo's calcium per 100 g (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(live("food", OWN))).id, "ca", 101 + i]),
    { ok: made },
  ),
  act(
    "food-actions.ts",
    "sourceSet",
    "where a cibo's kcal come from (/cibo/elenco)",
    async (c) => from(FOODS, [(await c.one(live("food", OWN))).id, "kcal", "label"]),
    { ok: made },
  ),
  act(
    "food-actions.ts",
    "binBrand",
    "a brand and its packs (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(BRANDED, i * 3)).product]),
    { ok: made },
  ),
  act(
    "food-actions.ts",
    "binPack",
    "a pack (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(BRANDED, i * 3)).format]),
    { ok: made },
  ),
  act(
    "food-actions.ts",
    "binBack",
    "a pack's bin undone (/cibo/elenco)",
    (c, i, token) => from(FOODS, [token]),
    {
      setup: async (c, i) =>
        (
          await c.app.act(`${DIR}food-actions.ts#binPack`, FOODS, [
            (await c.one(BRANDED, i * 3)).format,
          ])
        ).value.undo,
      ok: yes,
    },
  ),
  act(
    "food-actions.ts",
    "barcodeLookup",
    "a code no cibo of his has: the stand-in answers (/cibo/elenco)",
    (c, i) => from(FOODS, [code(i)]),
    { reads: true, ok: (g) => g.value?.status === "found" },
  ),
  act(
    "food-actions.ts",
    "barcodeLookup",
    "a code one of his cibi has (/cibo/elenco)",
    async (c, i) =>
      from(FOODS, [
        (
          await c.one(
            `select v.text from catalog_values v join catalog_items f on f.id = v.item_id and f.deleted_at is null and f.archived_at is null
             where v.field = 'barcode' and v.text ~ '^[0-9]{13}$' order by v.text`,
            i,
          )
        ).text,
      ]),
    { case: "his", reads: true, ok: (g) => g.value?.status === "mine" },
  ),
  act(
    "food-actions.ts",
    "offerFromCode",
    "a code's brand previewed on a cibo, written and rolled back; the stand-in answers (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(live("food", OWN), i)).id, code(i), []]),
    { reads: true, ok: (g) => !!g.value?.row },
  ),
  act(
    "food-actions.ts",
    "addBrandFromCode",
    "a code's brand on a cibo; the stand-in answers (/cibo/elenco)",
    async (c, i) => from(FOODS, [(await c.one(live("food", OWN), i)).id, code(i), []]),
    { ok: (g) => g.value?.ok },
  ),
  act(
    "food-actions.ts",
    "newFood",
    "a cibo of only its name (/cibo/elenco)",
    (c, i) => from(FOODS, ["Misura " + i, true]),
    { ok: made },
  ),
  act(
    "food-actions.ts",
    "newFoodFromCode",
    "a code's cibo, brand and pack; the stand-in answers (/cibo/elenco)",
    (c, i) => from(FOODS, [code(i)]),
    { ok: made },
  ),
  act(
    "food-actions.ts",
    "bought",
    "a purchase of a cibo (/cibo/cibo/[id])",
    async (c, i) => {
      const { id } = await c.one(live("food", OWN), i);
      return from("/cibo/cibo/" + id, [
        id,
        id,
        formData({ quantity: 500 + i, packages: 1, price: "2,50", shop: "" }),
      ]);
    },
  ),
  act(
    "food-actions.ts",
    "counted",
    "what is left of a cibo (/cibo/cibo/[id])",
    async (c, i) => {
      const { id } = await c.one(live("food", OWN), i);
      return from("/cibo/cibo/" + id, [id, formData({ left: 100 + i })]);
    },
  ),
];

const MEAL = live(
  "recipe",
  "and (select count(*) from catalog_parts p where p.item_id = i.id) > 2 and not exists (select 1 from catalog_parts p join catalog_items f on f.id = p.part_item_id where p.item_id = i.id and (f.catalog <> 'food' or f.archived_at is not null or f.deleted_at is not null))",
);
/** A pasto typed as its numbers. */
const TYPED = live(
  "recipe",
  "and exists (select 1 from catalog_values v where v.item_id = i.id and v.field = 'estimate' and v.bool)",
);
/** One of the copy's typed pasti; a copy with none has one made, put back after the call. */
async function typed(c, i) {
  if (!(await c.q(TYPED)).length) {
    const made = await c.one(
      "insert into catalog_items (id, user_id, catalog, name) select gen_random_uuid(), user_id, 'recipe', 'Misura' from settings returning id, user_id",
    );
    await c.q(
      "insert into catalog_values (user_id, item_id, field, bool) values ($1, $2, 'estimate', true)",
      [made.user_id, made.id],
    );
  }
  return c.one(TYPED, i);
}
const SAID = { kcal: 600, protein: 30, carbs: 70, fat: 20, fibre: 6, grams: 5000 };
const LINE = `select p.item_id as id, p.part_item_id as food, p.defaults, b.id as product from catalog_parts p
  join catalog_items m on m.id = p.item_id and m.catalog = 'recipe' and m.deleted_at is null and m.archived_at is null
  join catalog_items f on f.id = p.part_item_id and f.catalog = 'food' and f.deleted_at is null and f.archived_at is null
  left join lateral (select x.id from catalog_items x where x.parent_id = f.id and x.catalog = 'product' and x.deleted_at is null and x.archived_at is null order by x.id limit 1) b on true
  where p.defaults->>'preferredProduct' is null order by m.name, p.position`;
/** A meal put inside another, so there is a held line to change. */
const holding = async (c, i) => {
  const [meal, held] = [await c.one(MEAL, i), await c.one(MEAL, i + 1)];
  await c.app.act(`${DIR}kin-actions.ts#heldAdd`, MEALS, [meal.id, held.id]);
  return { meal: meal.id, held: held.id };
};
/** The same, the held one's dish made in one more way. */
const twoWaysHeld = async (c, i) => {
  const k = await holding(c, i);
  const add = `${DIR}kin-actions.ts#wayAdd`;
  const { value } = await c.app.act(add, MEALS, [k.held, "Misura " + i, k.held]);
  return { ...k, way: value.made };
};
/** A pasto whose name no cibo has: it can be one. */
const DISH = MEAL.replace(
  " order by ",
  " and not exists (select 1 from catalog_items n where n.catalog = 'food' and lower(n.name) = lower(i.name)) order by ",
);
const once = () => ({ id: crypto.randomUUID(), lost: [] });
/** A pasto made an ingrediente through the app: the cooked food's id. */
const cooked = async (c, i) => {
  const { id } = await c.one(DISH, i);
  const act = `${DIR}cook-actions.ts#dishCook`;
  await c.app.act(act, MEALS, [id, 5000, false, once()]);
  const food = "select id from catalog_items where catalog = 'food' and based_on_id = $1";
  return (await c.one(food, 0, [id])).id;
};
/** The pasti's lines whose food takes a prep: the app says which (`mealPreps`), asked once an app. */
const takes = new WeakMap();
async function prepped(c, i) {
  if (!takes.has(c.app)) {
    const found = [];
    for (const l of await c.q(LINE)) {
      const said =
        (await c.app.act(`${DIR}meal-preps.ts#mealPreps`, MEALS, [l.id])).value ?? {};
      const key = /"key":"([A-Za-z]{1,20})"/.exec(
        JSON.stringify(said[l.food] ?? null),
      )?.[1];
      if (key) found.push({ ...l, preps: [key] });
      if (found.length === 3) break;
    }
    takes.set(c.app, found);
  }
  const lines = takes.get(c.app);
  if (!lines.length) throw new Error("no pasto's food takes a prep");
  return lines[i % lines.length];
}
const meals = [
  act(
    "kin-actions.ts",
    "heldAdd",
    "a pasto put inside another (/cibo/elenco?vista=pasti)",
    async (c, i) =>
      from(MEALS, [(await c.one(MEAL, i)).id, (await c.one(MEAL, i + 1)).id]),
    { ok: said },
  ),
  act(
    "kin-actions.ts",
    "heldSet",
    "a held pasto's «× k» (/cibo/elenco?vista=pasti)",
    (c, i, k) => from(MEALS, [k.meal, k.held, 2 + i]),
    { setup: holding, ok: said },
  ),
  act(
    "kin-actions.ts",
    "heldSet",
    "a held pasto swiped out (/cibo/elenco?vista=pasti)",
    (c, i, k) => from(MEALS, [k.meal, k.held, null]),
    { case: "out", setup: holding, ok: said },
  ),
  act(
    "kin-actions.ts",
    "heldSwap",
    "a held pasto on another of its ricette (/cibo/elenco?vista=pasti)",
    (c, i, k) => from(MEALS, [k.meal, k.held, k.way, once()]),
    { setup: twoWaysHeld, ok: said },
  ),
  act(
    "kin-actions.ts",
    "wayAdd",
    "a new ricetta of a pasto (/cibo/elenco?vista=pasti)",
    async (c, i) => {
      const { id } = await c.one(MEAL, i);
      return from(MEALS, [id, "Misura " + i, id]);
    },
    { ok: said },
  ),
  act(
    "kin-actions.ts",
    "mealTurn",
    "a typed pasto made an ingrediente (/cibo/elenco?vista=pasti)",
    (c, i, k) => from(MEALS, [k, "food"]),
    {
      setup: async (c, i) => {
        const { id } = await typed(c, i);
        for (const said of Object.entries(SAID))
          await c.app.act(`${DIR}food-actions.ts#estimateSet`, MEALS, [id, ...said]);
        return id;
      },
      ok: said,
    },
  ),
  act(
    "cook-actions.ts",
    "dishPot",
    "what a pasto of foods holds, its key tapped (/cibo/elenco?vista=pasti)",
    async (c, i) => from(MEALS, [(await c.one(DISH, i)).id]),
    { reads: true, ok: made },
  ),
  act(
    "cook-actions.ts",
    "dishWeigh",
    "a pasto's cooked weight typed (/cibo/elenco?vista=pasti)",
    async (c, i) => from(MEALS, [(await c.one(DISH, i)).id, 5000 + i]),
    { ok: said },
  ),
  act(
    "cook-actions.ts",
    "dishCook",
    "a cooked pasto made an ingrediente (/cibo/elenco?vista=pasti)",
    async (c, i) => from(MEALS, [(await c.one(DISH, i)).id, 5000 + i, false, once()]),
    { ok: said },
  ),
  act(
    "cook-actions.ts",
    "dishCook",
    "a cooked ingrediente weighed again (/cibo/elenco)",
    (c, i, k) => from(FOODS, [k, 6000 + i, true, once()]),
    { case: "again", setup: cooked, ok: said },
  ),
  act(
    "kin-actions.ts",
    "mealJoin",
    "a pasto joined to another (/cibo/elenco?vista=pasti)",
    async (c, i) => {
      const meal = await c.one(MEAL, i);
      const dish = await c.one(live("recipe", `and i.id <> '${meal.id}'`));
      return from(MEALS, [meal.id, dish.id]);
    },
    { ok: said },
  ),
  act(
    "kin-actions.ts",
    "mealFood",
    "a pasto's food, its grams (/cibo/elenco?vista=pasti)",
    async (c, i) => {
      const l = await c.one(LINE);
      return from(MEALS, [l.id, l.food, 111 + i]);
    },
    { ok: said },
  ),
  act(
    "kin-actions.ts",
    "mealFoodBrand",
    "a pasto's food on one of its brands (/cibo/elenco?vista=pasti)",
    async (c, i) => {
      const l = await c.one(
        LINE.replace("order by m.name", "and b.id is not null order by m.name"),
        i,
      );
      return from(MEALS, [l.id, l.food, l.product]);
    },
    { ok: said },
  ),
  act(
    "kin-actions.ts",
    "mealFoodPreps",
    "a pasto's food as he eats it (/cibo/elenco?vista=pasti)",
    (c, i, k) => from(MEALS, [k.id, k.food, k.preps]),
    {
      setup: prepped,
      ok: yes,
    },
  ),
  act(
    "kin-actions.ts",
    "newMeal",
    "a pasto of one food (/cibo/elenco?vista=pasti)",
    async (c, i) => from(MEALS, ["Misura " + i, (await c.one(live("food", OWN), i)).id]),
    { ok: made },
  ),
  act(
    "line-foods.ts",
    "lineFoods",
    "the foods a line can take (/cibo/elenco?vista=pasti)",
    () => from(MEALS, []),
    { reads: true, ok: (g) => g.value?.cibi?.length > 0 },
  ),
  act(
    "line-foods.ts",
    "lineFoods",
    "the foods and pasti a pasto's line can take (/cibo/elenco?vista=pasti)",
    () => from(MEALS, [true]),
    { case: "pasti", reads: true, ok: (g) => g.value?.cibi?.length > 0 },
  ),
  act(
    "meal-preps.ts",
    "mealPreps",
    "a pasto's foods, how they can be eaten (/cibo/elenco?vista=pasti)",
    (c, i, id) => from(MEALS, [id]),
    {
      setup: async (c, i) => (await prepped(c, i)).id,
      reads: true,
      ok: (g) => Object.keys(g.value ?? {}).length > 0,
    },
  ),
  act(
    "recipe-actions.ts",
    "createSaved",
    "a new pasto of three foods (/cibo/pasto/nuovo)",
    async (c, i) => {
      const three = (await c.q(live("food", OWN))).slice(i, i + 3);
      return from("/cibo/pasto/nuovo", [
        null,
        { ...NEW, lines: [] },
        formData({
          recipeName: "Misura " + i,
          lines: JSON.stringify(three.map((f) => ({ key: f.id, quantity: "100" }))),
        }),
      ]);
    },
  ),
  act(
    "recipe-actions.ts",
    "replaceSaved",
    "a pasto's foods, one more gram each (/cibo/pasto/[id]/componi)",
    async (c, i) => {
      const m = await c.one(MEAL, i);
      const parts = await c.q(
        "select part_item_id as id, quantity from catalog_parts p join catalog_items f on f.id = p.part_item_id and f.catalog = 'food' where item_id = $1 order by position",
        [m.id],
      );
      return from(`/cibo/pasto/${m.id}/componi`, [
        m.id,
        { ...NEW, lines: [] },
        formData({
          recipeName: m.name,
          lines: JSON.stringify(
            parts.map((p) => ({
              key: p.id,
              quantity: String(Number(p.quantity) + 1 + i),
            })),
          ),
        }),
      ]);
    },
  ),
  act(
    "recipe-actions.ts",
    "logRecipeNow",
    "a pasto logged now (/cibo/pasto/[id])",
    async (c, i) => {
      const m = await c.one(MEAL, i);
      return from("/cibo/pasto/" + m.id, [m.id]);
    },
  ),
];

// two foods with no child of the same name: the plain case, so the number is one merge, not several (W-246)
const PAIR = `select a.id as a, b.id as b from (${live("food", OWN, "1").replace("order by 1", "")}) a
  join (${live("food", OWN, "1").replace("order by 1", "")}) b on a.id < b.id
  where not exists (select 1 from catalog_items x join catalog_items y on lower(y.name) = lower(x.name)
    where x.parent_id = a.id and y.parent_id = b.id and x.deleted_at is null and y.deleted_at is null)
  order by md5(a.id::text || b.id::text)`;
const TWINS = "/cibo/elenco/doppioni";
const twin = (name, asked, args) => ({
  id: `action:shells/web/src/app/(app)/[area]/elenco/doppioni/actions.ts#${name}`,
  kind: "action",
  asked,
  call: async (c, i) => {
    const p = await c.one(PAIR, i * 11);
    return from(TWINS, args(p.a, p.b, i));
  },
});
const twins = [
  twin("asBrand", "a cibo made a brand of another (/cibo/elenco/doppioni)", (a, b, i) => [
    a,
    b,
    formData({ brand: "Marca misura " + i }),
  ]),
  twin("asOne", "two cibi made one (/cibo/elenco/doppioni)", (a, b) => [
    b,
    a,
    formData({}),
  ]),
  twin("notTwins", "two cibi said different (/cibo/elenco/doppioni)", (a, b) => [
    a,
    b,
    formData({}),
  ]),
];

export default { objects, foods, meals, twins };
