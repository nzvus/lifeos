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
  page("/kit", "/kit, as production has it: a «not found»", "/kit", { gone: true }),
  page(
    "/kit/oggetto",
    "/kit/oggetto, as production has it: a «not found»",
    "/kit/oggetto",
    {
      gone: true,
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

export default { pages, routes };
