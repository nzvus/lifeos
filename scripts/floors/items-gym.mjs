// The ledger's items, how each is called: the gym. A session is started through the app before
// each call (not counted), on his scheda with the most exercises.
import { live } from "./items-objects.mjs";

const GYM = "action:shells/web/src/app/(app)/palestra/actions.ts#";
const ROUTINE = live(
  "routine",
  "",
  "(select count(*) from catalog_parts p where p.item_id = i.id) desc, i.id",
);
const EXERCISE = live(
  "exercise",
  "and exists (select 1 from entries e where e.item_id = i.id and e.status = 'done')",
);
const yes = (g) => g.value === true;
const set = (i) => ({
  reps: String(8 + i),
  loadKg: "20",
  rir: "",
  durationS: "",
  warmup: false,
});

async function started(c) {
  const { to } = await c.app.act(GYM + "startGym", "/palestra", [
    (await c.one(ROUTINE)).id,
  ]);
  const id = to.split("/").at(-1);
  const kids = await c.q(
    `select e.id, e.item_id as item from entries e join entry_values v on v.entry_id = e.id and v.field = 'position'
     where e.parent_id = $1 and e.deleted_at is null order by v.num`,
    [id],
  );
  if (!kids.length) throw new Error("the session has no exercise");
  return { id, page: "/corpo/sessione/" + id, kids };
}
const tick = (c, s, i, timing = {}) =>
  c.app.act(GYM + "tickSet", s.page, [
    s.kids[0].id,
    0,
    set(i),
    { id: crypto.randomUUID(), ...timing },
  ]);
/** A set done one side at a time: two rows, sx then dx. */
async function sided(c, i) {
  const s = await started(c);
  const now = Date.parse(c.now());
  await tick(c, s, i, {
    startedAt: now - 9e4,
    endedAt: now - 1e3,
    sides: { leftEnd: now - 6e4, rightStart: now - 4e4 },
  });
  return s;
}
const ticked = async (c, i) => {
  const s = await started(c);
  await tick(c, s, i);
  return s;
};
const act = (name, asked, call, more = {}) => ({
  id: GYM + name,
  kind: "action",
  asked,
  setup: started,
  ok: yes,
  ...more,
  call: async (c, i, s) => ({ from: s?.page ?? more.from, args: await call(c, i, s) }),
});
const HERE = "(/corpo/sessione/[id], a session just started)";
const any = () => true;

const gym = [
  act(
    "startGym",
    "his longest scheda started (/palestra)",
    async (c) => [(await c.one(ROUTINE)).id],
    { setup: undefined, from: "/palestra", ok: any },
  ),
  act(
    "startThing",
    "a scheda started from the add (/oggi)",
    async (c) => ["item:" + (await c.one(ROUTINE)).id],
    { setup: undefined, from: "/oggi", ok: any },
  ),
  {
    id: "route:/api/palestra",
    kind: "route",
    case: "a scheda started from the add of a device's day",
    asked: "a scheda started from the add of a device's day",
    call: async (c) => {
      const body = JSON.stringify({ key: "item:" + (await c.one(ROUTINE)).id });
      const type = { "content-type": "application/json" };
      return { get: () => c.send("POST", "/api/palestra", type, body) };
    },
  },
  act(
    "tickSet",
    `a set done ${HERE}`,
    (c, i, s) => [s.kids[0].id, 0, set(i), { id: crypto.randomUUID() }],
    {
      ok: (g) => g.value?.position === 0,
    },
  ),
  act("untickSet", `a set taken back ${HERE}`, (c, i, s) => [s.kids[0].id, 0], {
    setup: ticked,
    ok: (g) => !!g.value,
  }),
  act(
    "changeGymSet",
    `the reps of a set done ${HERE}`,
    (c, i, s) => [s.kids[0].id, 0, { reps: String(21 + i) }],
    { setup: ticked, ok: (g) => g.value === null },
  ),
  act(
    "changeGymSide",
    `one side's reps of a set done a side at a time ${HERE}`,
    (c, i, s) => [s.kids[0].id, 0, "right", 21 + i],
    { setup: sided },
  ),
  act("addGymExercise", `an esercizio more ${HERE}`, async (c, i, s) => {
    const inside = new Set(s.kids.map((k) => k.item));
    const others = (await c.q(EXERCISE)).filter((x) => !inside.has(x.id));
    return [s.id, others[i % others.length].id];
  }),
  act(
    "swapGym",
    `an esercizio for another ${HERE}`,
    async (c, i, s) => {
      const inside = new Set(s.kids.map((k) => k.item));
      const others = (await c.q(EXERCISE)).filter((x) => !inside.has(x.id));
      return [s.kids[1].id, others[i % others.length].id];
    },
    { ok: (g) => !!g.value },
  ),
  act("skipGymExercise", `an esercizio skipped ${HERE}`, (c, i, s) => [
    s.kids[i % s.kids.length].id,
    true,
  ]),
  act("dropGymExercise", `an esercizio taken out ${HERE}`, (c, i, s) => [
    s.kids[i % s.kids.length].id,
    true,
  ]),
  act("setsGym", `an esercizio's sets ${HERE}`, (c, i, s) => [s.kids[0].id, 1 + (i % 8)]),
  act("readinessGym", `«come stai» of the session ${HERE}`, (c, i, s) => [
    s.id,
    1 + (i % 5),
  ]),
  act("restGym", `an esercizio's pausa ${HERE}`, (c, i, s) => [s.kids[0].item, 121 + i]),
  act("setupGym", `an esercizio's setup ${HERE}`, (c, i, s) => [s.kids[0].item, 21 + i]),
  act(
    "saveRoutineGym",
    "the session's exercises kept as the scheda (/corpo/sessione/[id], one taken out before)",
    (c, i, s) => [s.id],
    {
      setup: async (c, i) => {
        const s = await started(c);
        await c.app.act(GYM + "dropGymExercise", s.page, [
          s.kids[i % s.kids.length].id,
          true,
        ]);
        return s;
      },
    },
  ),
  act(
    "finishGym",
    "the session ended (/corpo/sessione/[id], one set done)",
    (c, i, s) => [s.id],
    { setup: ticked, ok: any },
  ),
  act(
    "reopenGym",
    "a session of the past opened again (/corpo/sessione/[id])",
    (c, i, s) => [s.id],
    {
      setup: async (c, i) => {
        const { id } = await c.one(
          "select id from entries where kind = 'session' and status = 'done' and deleted_at is null and end_at is not null order by day desc, id",
          i,
        );
        return { id, page: "/corpo/sessione/" + id };
      },
      ok: any,
    },
  ),
  act(
    "removeGym",
    "a session deleted (/corpo/sessione/[id])",
    (c, i, s) => [c.today, s.id],
    { ok: any },
  ),
];

export default { gym };
