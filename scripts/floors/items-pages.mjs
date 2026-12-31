// The ledger's items, how each is asked: the pages and routes with no number yet. A row of more
// than one address names each (`case`); its number is the worst of them.
import { live } from "./items-objects.mjs";

const page = (route, asked, url, more = {}) => ({
  id: "page:" + route,
  kind: "page",
  case: asked,
  asked,
  call: async (c) => {
    const to = typeof url === "function" ? await url(c) : url;
    return { get: () => (more.anon ? c.app.anon("GET", to) : c.app.page(to)) };
  },
  ...more,
});
const route = (path, asked, url, more = {}) => ({
  ...page(path, asked, url, more),
  id: "route:" + path,
  kind: "route",
});

/** One address of an area's page, or of each area in the list. */
const each = (r, list, more) => list.map((to) => page(r, to, to, more));
/** The page of an object: the address of the row a query finds. */
const thing = (r, asked, base, sql, end = "") =>
  page(r, asked, async (c) => base + (await c.one(sql)).id + end);
const ENTRY = (kind, order = "e.day desc") =>
  `select e.id from entries e where e.kind = '${kind}' and e.deleted_at is null and e.parent_id is null order by ${order}, e.id`;
const LINES = "(select count(*) from entry_lines l where l.entry_id = e.id) desc";
const PARTS = "(select count(*) from catalog_parts p where p.item_id = i.id) desc, i.id";
/** The day of most lines but the last: a day that is over, as a tap back finds it. */
const FULL_DAY = `select e.day::text as day from entries e join entry_lines l on l.entry_id = e.id
  where e.deleted_at is null and e.status = 'done' and e.day < $1 group by e.day order by count(*) desc, e.day`;

const AREAS = ["/cibo", "/corpo", "/mente", "/soldi"];
const areas = [
  ...each("/[area]/[[...day]]", AREAS),
  ...each("/[area]/elenco", [
    "/cibo/elenco",
    "/cibo/elenco?vista=pasti",
    "/corpo/elenco",
    "/corpo/elenco?vista=schede",
    "/mente/elenco",
    "/soldi/elenco",
  ]),
  ...each("/[area]/elenco/doppioni", ["/cibo/elenco/doppioni", "/corpo/elenco/doppioni"]),
  ...each(
    "/[area]/piano",
    AREAS.map((a) => a + "/piano"),
  ),
  ...each(
    "/[area]/andamento",
    AREAS.map((a) => a + "/andamento"),
  ),
  ...each("/[area]/andamento/[tracker]", [
    "/corpo/andamento/passi",
    "/corpo/andamento/peso",
    "/corpo/andamento/sonno",
    "/cibo/andamento/acqua",
  ]),
  ...each("/[area]/andamento/legami", ["/mente/andamento/legami"]),
  thing(
    "/[area]/[type]/[id]",
    "/cibo/cibo/[id], the cibo of most righe",
    "/cibo/cibo/",
    live(
      "food",
      "",
      "(select count(*) from entry_lines l where l.item_id = i.id) desc, i.id",
    ),
  ),
  thing(
    "/[area]/[type]/[id]",
    "/cibo/pasto/[id], the pasto of most cibi",
    "/cibo/pasto/",
    live("recipe", "", PARTS),
  ),
  thing(
    "/[area]/[type]/[id]",
    "/corpo/esercizio/[id], the esercizio done most",
    "/corpo/esercizio/",
    live(
      "exercise",
      "",
      "(select count(*) from entries e where e.item_id = i.id) desc, i.id",
    ),
  ),
  thing(
    "/[area]/[type]/[id]",
    "/corpo/scheda/[id], the scheda of most esercizi",
    "/corpo/scheda/",
    live("routine", "", PARTS),
  ),
  thing(
    "/[area]/[type]/[id]/componi",
    "/cibo/pasto/[id]/componi, the pasto of most cibi",
    "/cibo/pasto/",
    live("recipe", "", PARTS),
    "/componi",
  ),
  thing(
    "/[area]/[type]/[id]/componi",
    "/corpo/scheda/[id]/componi, the scheda of most esercizi",
    "/corpo/scheda/",
    live("routine", "", PARTS),
    "/componi",
  ),
  thing(
    "/[area]/ciclo/[id]",
    "/corpo/ciclo/[id] (the old address, a redirect to /oggi/ciclo/[id])",
    "/corpo/ciclo/",
    live("cycle"),
  ),
];
const today = [
  page("/oggi/[[...day]]", "/oggi", "/oggi"),
  page(
    "/oggi/[[...day]]",
    "/oggi/[day], the past day of most righe",
    async (c) => "/oggi/" + (await c.one(FULL_DAY, 0, [c.today])).day,
  ),
  thing(
    "/oggi/[type]/[id]/componi",
    "/oggi/ciclo/[id]/componi",
    "/oggi/ciclo/",
    live("cycle"),
    "/componi",
  ),
  ...each("/oggi/piano", ["/oggi/piano", "/oggi/piano?archiviati=1"]),
  ...each("/oggi/andamento", [
    "/oggi/andamento",
    "/oggi/andamento?giorni=30",
    "/oggi/andamento?giorni=90",
  ]),
  ...each("/oggi/andamento/come-valutiamo", [
    "/oggi/andamento/come-valutiamo",
    "/oggi/andamento/come-valutiamo?modello=food",
    "/oggi/andamento/come-valutiamo?modello=weighing",
    "/oggi/andamento/come-valutiamo?modello=sleep",
  ]),
  ...each("/oggi/andamento/obiettivi", ["/oggi/andamento/obiettivi"]),
  ...each("/oggi/andamento/obiettivi/nuovo", ["/oggi/andamento/obiettivi/nuovo"]),
  ...each("/palestra", ["/palestra"]),
  ...each("/profilo", ["/profilo"]),
  ...each("/profilo/cestino", ["/profilo/cestino"]),
  ...each("/aggiungi/pasto", ["/aggiungi/pasto"]),
  ...each("/aggiungi/spesa", ["/aggiungi/spesa"]),
  thing(
    "/voce/[id]",
    "/voce/[id], the pasto of most righe",
    "/voce/",
    ENTRY("meal", LINES),
  ),
  thing("/voce/[id]", "/voce/[id], a weigh-in", "/voce/", ENTRY("weigh_in")),
  thing("/voce/[id]", "/voce/[id], a spesa", "/voce/", ENTRY("movement")),
];

/** Past sessions: the one of most sets, the last, the one of most exercises. */
const SESSIONS = {
  "the session of most sets":
    "(select count(*) from training_sets s join entries k on k.id = s.entry_id where k.parent_id = e.id) desc",
  "the last session": "e.day desc",
  "the session of most exercises":
    "(select count(*) from entries k where k.parent_id = e.id and k.deleted_at is null) desc",
};
const pages = [
  page("/", "/ (a redirect to /oggi)", "/"),
  ...Object.entries(SESSIONS).map(([asked, order]) =>
    page(
      "/[area]/sessione/[id]",
      `/corpo/sessione/[id], ${asked}`,
      async (c) =>
        "/corpo/sessione/" +
        (
          await c.one(
            `select e.id from entries e where e.kind = 'session' and e.deleted_at is null order by ${order}, e.id`,
          )
        ).id,
    ),
  ),
  page(
    "/aggiungi",
    "/aggiungi?giorno= (a redirect to the day)",
    (c) => "/aggiungi?giorno=" + c.today,
  ),
  page(
    "/oggi/elenco",
    "/oggi/elenco (a redirect to the last area's Elenco)",
    "/oggi/elenco",
  ),
  ...["cycle", "block"].map((t) =>
    page(
      "/oggi/[type]/[id]",
      `/oggi/${t === "cycle" ? "ciclo" : "blocco"}/[id]`,
      async (c) =>
        `/oggi/${t === "cycle" ? "ciclo" : "blocco"}/` + (await c.one(live(t))).id,
    ),
  ),
  page("/oggi/[type]/[id]", "/oggi/tracker/nuovo", "/oggi/tracker/nuovo"),
  // the gallery is not in the running app (`features/gallery/allowed.ts`): measured as it is there
  page("/kit", "/kit, as production has it: a «not found»", "/kit", {
    gone: true,
    status: 404,
  }),
  page(
    "/kit/oggetto",
    "/kit/oggetto, as production has it: a «not found»",
    "/kit/oggetto",
    {
      gone: true,
      status: 404,
    },
  ),
  // the shell the device keeps (W-237): nothing of the user in it, so asked signed out
  page("/locale", "/locale, the page the device keeps", "/locale", { anon: true }),
  page("/sign-in", "/sign-in, signed out", "/sign-in", { anon: true }),
  page("/sign-up", "/sign-up, signed out", "/sign-up", { anon: true }),
];

const sessions = async (c) => {
  await c.q("delete from rate_limit returning 1 as gone");
  return Number((await c.one("select count(*) as n from session")).n);
};
const login = (c) => ({
  get: () =>
    c.app.anon("POST", "/api/auth/sign-in/email", c.json, JSON.stringify(c.app.who)),
});
const routes = [
  route("/api/health", "GET, no session", "/api/health", { anon: true }),
  route("/profilo/csv", "every pasto as a sheet (?tipo=meal)", "/profilo/csv?tipo=meal"),
  route(
    "/profilo/csv",
    "every sleep as a sheet (?tipo=sleep)",
    "/profilo/csv?tipo=sleep",
  ),
  route(
    "/profilo/csv",
    "every session as a sheet, a row a set (?tipo=session)",
    "/profilo/csv?tipo=session",
  ),
  route(
    "/profilo/csv",
    "the things a pasto is about (?tipo=meal&come=cose)",
    "/profilo/csv?tipo=meal&come=cose",
  ),
  route("/profilo/esporta", "everything of his as a file", "/profilo/esporta"),
  route(
    "/api/meteo",
    "today's weather, for the day a device draws",
    (c) => "/api/meteo?giorno=" + c.today,
  ),
  {
    ...route("/api/auth/[...all]", "sign-in with the email and the password", ""),
    setup: sessions,
    call: (c) => login(c),
    check: async (c, before) => (await sessions(c)) === before + 1,
  },
  {
    ...route("/api/auth/[...all]", "sign-out", ""),
    setup: async (c) => {
      await c.app.signIn();
      return sessions(c);
    },
    call: (c) => ({ get: () => c.app.send("POST", "/api/auth/sign-out", c.json, "{}") }),
    check: async (c, before) => {
      const done = (await sessions(c)) === before - 1;
      await c.app.signIn();
      return done;
    },
  },
];

/** A water tap's change as a device sends it: made by the app, read from its list, undone here. */
const tapped = async (c) => {
  await c.app.act(WATER, "/oggi", [c.today, 250]);
  const row = await c.one("select change_id as id, rows from changes order by seq desc");
  await c.app.control("restore");
  const [last] = await c.q("select max(seq) as mark from changes");
  return {
    mark: Number(last.mark ?? 0),
    changes: [{ changeId: row.id, rows: row.rows }],
  };
};
const WATER = "action:shells/web/src/app/(app)/oggi/[[...day]]/actions.ts#addWater";
/** A subscription of nobody's: `app.mjs` starts the app with no key, so nothing is pushed. */
const PAUSA = {
  sub: {
    endpoint: "https://fcm.googleapis.com/fcm/send/floors",
    keys: { p256dh: "floors", auth: "floors" },
  },
  inMs: 60_000,
  endAt: 0,
};
const post = (path, asked, setup, body, more = {}) => ({
  ...route(path, asked, path),
  setup,
  call: (c, i, made) => ({
    get: () => c.send("POST", path, c.json, JSON.stringify(body(c, made))),
  }),
  ...more,
});
const synced = (c, s, changes) => ({ device: "floors", mark: s.mark, changes });
const stored = async (c, s) =>
  (
    await c.q("select 1 as there from changes where change_id = $1", [
      s.changes[0].changeId,
    ])
  ).length === 1;
const device = [
  post(
    "/api/sync",
    "one water tap's batch, nothing new on the server",
    tapped,
    (c, s) => synced(c, s, s.changes),
    { check: stored },
  ),
  post("/api/sync", "a pull, nothing new", tapped, (c, s) => synced(c, s, [])),
  route("/api/sync/load", "a device's first load: every row of his", "/api/sync/load"),
  post(
    "/api/tempi",
    "20 waits a phone timed, one beacon",
    async (c) => Number((await c.one("select count(*) as n from timings")).n),
    (c) =>
      Array.from({ length: 20 }, (_, k) => ({
        at: Date.parse(c.now()) - k * 1000,
        kind: "tap",
        path: "/oggi",
        ms: 100 + k,
        bytes: null,
        device: "phone",
      })),
    {
      check: async (c, before) =>
        Number((await c.one("select count(*) as n from timings")).n) === before + 20,
    },
  ),
  // no key to send with here: the subscription checked, the push itself not made
  post(
    "/api/pausa",
    "a pausa's end asked for, no key to push with",
    undefined,
    () => PAUSA,
  ),
  // a 404 is its answer: `gone` is a page's
  route("/device/[...missing]", "a file the build did not make", "/device/x/nope.js", {
    anon: true,
    status: 404,
  }),
];

export default { pages, areas, today, routes, device };
