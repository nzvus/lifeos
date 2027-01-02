// The UI checks of interaction.md §8 (P9), on the local v2 at 390 px.
// Per page: targets under 44 × 44 (P3), primary actions (P5, exactly one),
// lists longer than 8 rows with no search in their section (P6); across pages:
// the visual forms of each verb (P5, one form per verb); per daily task: the
// scroll needed to reach its first control (P4).
//
// usage: node scripts/ui-check.mjs [--save | --compare] [--crawl] [--shots <dir>] [--width 390] [--base http://localhost:3200]
//   --width    the phone's width (390 by default; run 360 and 320 too: memory overflow-per-box)
//   --crawl    every page the app links to (one per kind of address), not only the list below
//   --shots    a full-page screenshot of each page into <dir>
//   --pages    only these paths, comma-separated (a round's address); no tasks
//   --list     names each target under 44 px and each siblings finding (tile gaps, looks and
//              heights per row, a column's edges, an empty hole in a tile)
//   --band     the empty band, px tall, that names a tile (24 by default)
//   --edges    what each tile's look says against what it is (`ui-edges.mjs`): how many of each
//              kind are right, page by page; with --list each one that is not. No baseline yet
//   --save     writes scripts/ui-baseline.json
//   --compare  exits 1 when a page or task is worse than the baseline
//   --tap      a CSS selector tapped first: the state it opens is measured, a sheet alone (no
//              tasks); given again, tapped after it (a box, then a day in it). Text in no tile,
//              rows off one grid, an empty band, a tile badly joined there: exits 1, no baseline
//   --made-up  the made-up account of `e2e/places.ts`, its clock and every page it names, each as
//              it opens and with its boxes open; with --compare or --seed, for the grid alone
//   --seed     writes the grid's lines (`ui-grid.mjs`) of a page the baseline does not hold
// Needs the dev server (`npm run dev`) and the local
// preview account (handoff: agent-preview@example.invalid).
import { chromium, devices } from "playwright";
import fs from "node:fs";
import { joinsInPage } from "./ui-joins.mjs";
import { edgesInPage } from "./ui-edges.mjs";
import { MADE_UP, NOW, PAGES as MADE_UP_PAGES } from "../e2e/places.ts";
import { measureConformity } from "../e2e/layout.ts";
import { siblingsInPage } from "./ui-measure.mjs";
import { gridInPage, onSheet } from "./ui-grid.mjs";

const arg = (k) => process.argv.includes(k);
const BASE = process.argv.includes("--base")
  ? process.argv[process.argv.indexOf("--base") + 1]
  : "http://localhost:3200";
const W = process.argv.includes("--width")
  ? Number(process.argv[process.argv.indexOf("--width") + 1])
  : 390;
// an empty hole this tall inside an instrument's tile is named (RULES_LOG 2 Dec)
const BAND_PX = process.argv.includes("--band")
  ? Number(process.argv[process.argv.indexOf("--band") + 1])
  : 24;
const BASELINE = new URL("./ui-baseline.json", import.meta.url);
const MADE = arg("--made-up");
const TAP = arg("--tap")
  ? process.argv.filter((_, i) => process.argv[i - 1] === "--tap")
  : null;
const EMAIL =
  process.env.UI_CHECK_EMAIL ?? (MADE ? MADE_UP.email : "agent-preview@example.invalid");
const PASSWORD =
  process.env.UI_CHECK_PASSWORD ?? (MADE ? MADE_UP.password : "preview-password-123");

/** The places and their main screens; object pages are found from their lists. */
const PAGES = [
  "/oggi",
  "/aggiungi/pasto",
  "/oggi/piano",
  "/oggi/andamento",
  "/cibo/elenco",
  "/corpo/elenco",
  "/corpo",
  "/cibo",
  "/corpo/piano",
  "/mente/piano",
  "/corpo/andamento",
  "/corpo/andamento/peso",
  "/soldi/andamento",
  "/palestra",
  "/profilo",
];
/** One object page of each kind: the first link of its list. */
const FIRST_OF = [
  ["/cibo/elenco", "a[href^='/cibo/cibo/']:not([href$='/nuovo'])"],
  ["/corpo/elenco", "a[href^='/corpo/esercizio/']:not([href$='/nuovo'])"],
];
/** Daily tasks (the study's most frequent): the page and the control that starts each. */
const TASKS = [
  ["acqua", "/oggi", "button[aria-label*='500 ml']"],
  ["palestra", "/palestra", "button.k-pick"],
  ["fatto", "/oggi", "button[aria-label$='segna fatto']"],
];
const VERBS = [
  "Aggiungi",
  "Elimina",
  "Modifica",
  "Salva",
  "Annulla",
  "Fatto",
  "Archivia",
];

const channel = process.env.E2E_CHANNEL;
const b = await chromium.launch(channel ? { channel } : {});
const p = await (
  await b.newContext({ ...devices["iPhone 13"], viewport: { width: W, height: 844 } })
).newPage();
if (MADE) await p.clock.setFixedTime(new Date(NOW));
await p.goto(BASE + "/sign-in", { timeout: 120000 });
await p.fill("input[type=email]", EMAIL);
await p.fill("input[type=password]", PASSWORD);
await p.click("button[type=submit]");
await p.waitForURL(/oggi/, { timeout: 120000 });

// --pages /a,/b: only these (a round on its own address, `?w50=a`), no lists, no tasks
const ONLY = arg("--pages")
  ? process.argv[process.argv.indexOf("--pages") + 1].split(",")
  : null;
const NAMED = ONLY || MADE || TAP;
const every = MADE
  ? [...Object.entries(MADE_UP_PAGES).map((e) => e.join("@")), "/kit"]
  : [...PAGES];
const pages = ONLY ?? every;
for (const [list, sel] of NAMED ? [] : FIRST_OF) {
  await p.goto(BASE + list, { timeout: 120000 });
  const href = await p
    .locator(sel)
    .first()
    .getAttribute("href")
    .catch(() => null);
  if (href) pages.push(href.replace(/\/[0-9a-f-]{36}/, "/:id") + "@" + href);
}

// --crawl: every page the app links to, one per kind of address (ids and days as :id, :day;
// only `vista` kept from the query), so the check covers the whole app, not only the list above.
if (arg("--crawl")) {
  const keyOf = (href) => {
    const u = new URL(href, BASE);
    const viewParam = u.searchParams.get("vista");
    return (
      u.pathname
        .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27}/g, "/:id")
        .replace(/\/\d{4}-\d{2}-\d{2}/g, "/:day") +
      (viewParam ? "?vista=" + viewParam : "")
    );
  };
  const known = new Map(pages.map((e) => (e.includes("@") ? e.split("@") : [e, e])));
  const todo = [...known.values()];
  while (todo.length && known.size < 90) {
    const url = todo.shift();
    // A link that downloads (the export) or fails is not a page: skip it.
    if (
      !(await p.goto(BASE + url, { timeout: 120000 }).then(
        () => true,
        () => false,
      ))
    ) {
      known.delete(keyOf(url));
      continue;
    }
    await p.waitForTimeout(800);
    const hrefs = await p.$$eval("a[href^='/']", (as) =>
      as.map((a) => a.getAttribute("href")),
    );
    for (const h of hrefs) {
      if (!h || /^\/(api|sign-|_next)|esporta/.test(h)) continue;
      const k = keyOf(h);
      if (!known.has(k)) {
        known.set(k, h);
        todo.push(h);
      }
    }
  }
  pages.length = 0;
  for (const [k, u] of known) pages.push(k === u ? k : k + "@" + u);
}
const SHOTS = arg("--shots") ? process.argv[process.argv.indexOf("--shots") + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const report = { pages: {}, verbs: {}, tasks: {} };
/** The grid's lines by width and place, their pixels out: a font moves an edge by one. */
const grid = {};
const gridAt = async (key) => {
  const lines = await p.evaluate(gridInPage);
  grid[`${W} ${key}`] = lines.map((l) => l.replace(/\d+/g, "#")).sort();
  if (arg("--list")) for (const l of lines) console.log(key + "  grid: " + l);
  return lines.length;
};
const forms = Object.fromEntries(VERBS.map((v) => [v, new Set()]));
for (const entry of pages) {
  const [name, url] = entry.includes("@") ? entry.split("@") : [entry, entry];
  await p.goto(BASE + url, { timeout: 120000 });
  await p.waitForTimeout(1500);
  for (const tap of TAP ?? []) {
    await p.locator(tap).first().click();
    await p.waitForTimeout(900);
  }
  const r = await p.evaluate((VERBS) => {
    const visible = (el) => {
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      return (
        s.visibility !== "hidden" && s.display !== "none" && r.width > 0 && r.height > 0
      );
    };
    const targets = [
      ...document.querySelectorAll(
        "a[href], button, input, select, [role=button], summary",
      ),
    ].filter(visible);
    // The target is the drawn box plus the strip a smaller control keeps around it (`::before`,
    // his 20 Nov §131: drawn 32–40, touched 44; PRD-12).
    const hit = (el) => {
      const r = el.getBoundingClientRect();
      const b = getComputedStyle(el, "::before");
      if (b.content === "none" || b.position !== "absolute") return r;
      const grow = (v) => Math.max(0, -(parseFloat(v) || 0));
      return {
        width: r.width + grow(b.left) + grow(b.right),
        height: r.height + grow(b.top) + grow(b.bottom),
      };
    };
    const small = targets.filter((el) => {
      const r = hit(el);
      return r.width < 44 || r.height < 44;
    });
    const primary = targets.filter((el) =>
      el.matches(".k-primary, .k-btn.primary"),
    ).length;
    const longLists = [...document.querySelectorAll("section")].filter((s) => {
      const rows = s.querySelectorAll(":scope .k-box").length;
      return rows > 8 && !s.querySelector("input[type=search], .k-search, .k-find");
    }).length;
    const verbForms = {};
    for (const el of targets) {
      const t = (el.textContent || el.getAttribute("aria-label") || "").trim();
      const v = VERBS.find((w) => t === w || t.startsWith(w + " "));
      if (v)
        (verbForms[v] ??= []).push(
          el.tagName.toLowerCase() + "." + [...el.classList].sort().join("."),
        );
    }
    // Shapes on the scales of shapes.md §2 (radius 0–20, space 0–32, type 12–40), as the
    // boards' audit: one count per value, class and property. And alignment: the left
    // edges that text starts on (many edges = things placed by hand).
    const SCALE = {
      radius: [0, 4, 8, 12, 16, 20],
      space: [0, 4, 8, 12, 16, 24, 32],
      font: [12, 14, 16, 19, 24, 30, 40],
    };
    const px = (v) => parseFloat(v) || 0;
    const seen = new Set();
    const edges = new Set();
    const off = (cat, v, el, prop) => {
      const n = Math.round(v * 10) / 10;
      if (n === 0 || SCALE[cat].includes(n)) return;
      const cls =
        (typeof el.className === "string" ? el.className : "").trim().split(/\s+/)[0] ||
        el.tagName.toLowerCase();
      seen.add(cat + "|" + n + "|" + cls + "|" + prop);
    };
    for (const el of document.querySelectorAll("main *, .k-page *, .k-sheet *")) {
      if (el.closest("svg, .k-glyph, .k-chart, .k-sky")) continue;
      const cs = getComputedStyle(el);
      if (cs.display === "none") continue;
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) continue;
      for (const c of ["TopLeft", "TopRight", "BottomRight", "BottomLeft"]) {
        const raw = cs["border" + c + "Radius"];
        const v = px(raw);
        if (raw.includes("%") || v >= Math.min(r.width, r.height) / 2 - 0.5) continue;
        off("radius", v, el, "radius");
      }
      if (el.childElementCount || (el.textContent || "").trim())
        for (const side of ["Top", "Right", "Bottom", "Left"])
          off("space", px(cs["padding" + side]), el, "padding");
      if (/flex|grid/.test(cs.display)) {
        off("space", px(cs.rowGap), el, "gap");
        off("space", px(cs.columnGap), el, "gap");
      }
      const own = [...el.childNodes].some(
        (n) => n.nodeType === 3 && n.textContent.trim(),
      );
      if (own) {
        off("font", px(cs.fontSize), el, "font");
        if (cs.display !== "inline" && r.left < 200) edges.add(Math.round(r.left));
      }
    }
    // A box's child past its right edge: a button, link, number, pill or line that sticks
    // out (the water row's «+500», 30 Oct, never seen until the user said it).
    let overflow = 0;
    for (const box of document.querySelectorAll(".k-box")) {
      const bb = box.getBoundingClientRect();
      if (!bb.width) continue;
      for (const el of box.querySelectorAll("button, a, .k-num, .k-pill, .k-sub")) {
        const e = el.getBoundingClientRect();
        if (e.width && e.right > bb.right + 0.5) overflow++;
      }
    }
    return {
      overflow,
      targets: targets.length,
      small: small.length,
      smallList: small.map((el) => {
        const r = el.getBoundingClientRect();
        const t = (el.textContent || el.getAttribute("aria-label") || "")
          .trim()
          .slice(0, 24);
        return `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} «${t}» ${Math.round(r.width)}×${Math.round(r.height)}`;
      }),
      primary,
      longLists,
      offScale: seen.size,
      edges: edges.size,
      verbForms,
    };
  }, VERBS);
  r.siblingList = await p.evaluate(siblingsInPage, BAND_PX);
  r.siblings = r.siblingList.length;
  const joins = await p.evaluate(joinsInPage);
  r.joins = joins.length;
  if (arg("--edges")) {
    const things = await p.evaluate(edgesInPage);
    const said = [...new Set(things.map((t) => t.is))].map((is) => {
      const of = things.filter((t) => t.is === is);
      return `${is} ${of.filter((t) => !t.bad).length} of ${of.length}`;
    });
    console.log(`${name}  edges: ${said.join(" · ")}`);
    if (arg("--list"))
      for (const t of things.filter((t) => t.bad))
        console.log(`${name}  ${t.bad}: ${t.what} «${t.words}» in «${t.where}»`);
  }
  const { text } = await p.evaluate(onSheet(measureConformity));
  r.loose = text.length;
  r.bands = r.siblingList.filter((s) => s.startsWith("empty band")).length;
  r.grid = await gridAt(name);
  if (arg("--list")) for (const t of text) console.log(name + "  in no tile: " + t);
  // The window as tall as the page (not a stitched full-page shot): fixed bars stay where the person sees them.
  if (SHOTS) {
    const h = await p.evaluate(() =>
      Math.min(
        6000,
        Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
      ),
    );
    await p.setViewportSize({ width: W, height: Math.max(844, h) });
    await p.waitForTimeout(600);
    await p.screenshot({
      path:
        SHOTS +
        "/" +
        // no ":" (from /:id, /:day): Android cannot store it, and the shots
        // land in ~/Syncthing, which then never finishes on the phone
        (name
          .replace(/:/g, "")
          .replace(/[^a-z0-9]+/gi, "_")
          .replace(/^_|_$/g, "") || "root") +
        ".png",
    });
    await p.setViewportSize({ width: W, height: 844 });
  }
  for (const [v, fs_] of Object.entries(r.verbForms))
    for (const f of fs_) forms[v].add(f);
  delete r.verbForms;
  if (arg("--list")) for (const s of r.smallList) console.log(name + "  " + s);
  delete r.smallList;
  if (arg("--list"))
    for (const s of r.siblingList) console.log(name + "  siblings: " + s);
  for (const s of joins) console.log(name + "  join: " + s);
  delete r.siblingList;
  report.pages[name] = r;
  if (!MADE || TAP) continue;
  const shut = p.locator('main button.k-head[aria-expanded="false"]');
  let opened = 0;
  for (; opened < 40 && (await shut.count()); opened++) await shut.first().click();
  if (!opened) continue;
  await p.waitForTimeout(700);
  r.grid += await gridAt(name + " open");
}
for (const v of VERBS) report.verbs[v] = forms[v].size;

for (const [task, url, sel] of NAMED ? [] : TASKS) {
  await p.goto(BASE + url, { timeout: 120000 });
  await p.waitForTimeout(1500);
  const top = await p
    .locator(sel)
    .first()
    .evaluate((el) => el.getBoundingClientRect().top + window.scrollY)
    .catch(() => null);
  // Scroll needed beyond the first screen to reach the task's first control (0 = visible at once).
  report.tasks[task] = top === null ? null : Math.max(0, Math.round(top - 844 + 60));
}
await b.close();

const worse = [];
const kept = () => JSON.parse(fs.readFileSync(BASELINE, "utf8"));
// behind a tap nothing old is kept: what a tap opens is right, or it is red
if (TAP)
  for (const [name, r] of Object.entries(report.pages))
    for (const [what, n] of [
      ["texts in no tile", r.loose],
      ["places off one grid", r.grid],
      ["cards with an empty band", r.bands],
      ["tiles badly joined to their part", r.joins],
    ])
      if (n) worse.push(`${name} after its tap: ${n} ${what}`);
// the grid's lines: a line the place does not hold is new, the baseline only shrinks
if (MADE && !TAP && (arg("--compare") || arg("--seed"))) {
  const file = kept();
  const held = (file.grid ??= {});
  for (const [key, lines] of Object.entries(grid)) {
    if (arg("--seed") && !(key in held)) held[key] = lines;
    const old = [...(held[key] ?? [])];
    const both = [];
    for (const l of lines) {
      const at = old.indexOf(l);
      if (at < 0) worse.push(`${key}: new, ${l}`);
      else both.push(...old.splice(at, 1));
    }
    if (arg("--seed")) held[key] = both;
  }
  if (arg("--seed")) fs.writeFileSync(BASELINE, JSON.stringify(file, null, 1) + "\n");
} else if (arg("--compare") && !TAP && fs.existsSync(BASELINE)) {
  const base = kept();
  for (const [name, r] of Object.entries(report.pages)) {
    const o = base.pages[name];
    if (!o) continue;
    if (r.small > o.small)
      worse.push(`${name}: ${r.small} targets < 44 px (was ${o.small})`);
    if (r.longLists > o.longLists)
      worse.push(`${name}: ${r.longLists} long lists without Find (was ${o.longLists})`);
    if (o.primary === 1 && r.primary !== 1)
      worse.push(`${name}: ${r.primary} primary actions (was 1)`);
    if (o.offScale !== undefined && r.offScale > o.offScale)
      worse.push(`${name}: ${r.offScale} shapes off the scale (was ${o.offScale})`);
    if (r.overflow > (o.overflow ?? 0))
      worse.push(
        `${name}: ${r.overflow} things past their box's edge (was ${o.overflow ?? 0})`,
      );
    if (o.siblings !== undefined && r.siblings > o.siblings)
      worse.push(
        `${name}: ${r.siblings} tile gaps or looks out of line (was ${o.siblings})`,
      );
    if (r.joins > (o.joins ?? 0))
      worse.push(`${name}: ${r.joins} tiles badly joined to their part`);
    if (o.edges !== undefined && r.edges > o.edges)
      worse.push(`${name}: text starts on ${r.edges} left edges (was ${o.edges})`);
  }
  for (const [v, n] of Object.entries(report.verbs))
    if (n > (base.verbs[v] ?? n)) worse.push(`«${v}»: ${n} forms (was ${base.verbs[v]})`);
  for (const [t, s] of Object.entries(report.tasks)) {
    const o = base.tasks[t];
    if (o === undefined) continue;
    if (s === null && o !== null) worse.push(`${t}: its first control is gone`);
    else if (s !== null && o !== null && s > o + 50)
      worse.push(`${t}: ${s} px of scroll (was ${o})`);
  }
}

const sum = Object.values(report.pages).reduce(
  (a, r) => ({
    targets: a.targets + r.targets,
    small: a.small + r.small,
    noPrimary: a.noPrimary + (r.primary === 0 ? 1 : 0),
    offScale: a.offScale + r.offScale,
    loose: a.loose + r.loose,
    grid: a.grid + r.grid,
    bands: a.bands + r.bands,
  }),
  { targets: 0, small: 0, noPrimary: 0, offScale: 0, loose: 0, grid: 0, bands: 0 },
);
console.log(
  `pages ${Object.keys(report.pages).length} · targets ${sum.targets}, under 44 px ${sum.small} (${Math.round((sum.small / Math.max(1, sum.targets)) * 100)} %) · pages without a primary action ${sum.noPrimary} · shapes off the scale ${sum.offScale}`,
);
console.log(
  `texts in no tile ${sum.loose} · places off one grid ${sum.grid} · cards with an empty band ${sum.bands}`,
);
console.log(
  "forms per verb:",
  Object.entries(report.verbs)
    .map(([v, n]) => `${v} ${n}`)
    .join(" · "),
);
console.log(
  "scroll to the first control:",
  Object.entries(report.tasks)
    .map(([t, s]) => `${t} ${s === null ? "—" : s + " px"}`)
    .join(" · "),
);
if (arg("--save"))
  fs.writeFileSync(
    BASELINE,
    JSON.stringify({ ...report, grid: kept().grid }, null, 1) + "\n",
  );
if (worse.length) {
  console.log("WORSE than the baseline:\n  " + worse.join("\n  "));
  process.exit(1);
}
