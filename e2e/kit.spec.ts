// PAT-94: the kit gallery's phase 3 pieces, dark, at 390 and 320 px (one project each),
// compared with the committed images. A changed piece shows here before it reaches a screen.
import fs from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { galleryWhole } from "./gallery";

// A line too long for its tile rolls by script (`RollText`, W-114), which Playwright's own
// animation stop does not reach: the photos are taken with reduced motion, where it stays still
// with its «…» — else a photo catches it mid-roll (5 Dec, `kin` and `pasto-box`).
test.use({ reducedMotion: "reduce" });

const SECTIONS = [
  "cerca",
  "bilancio",
  "azioni",
  "compositore",
  "compositore-ordine",
  "timer",
  "elenco",
  "valori",
  "voce",
  "modulo",
  "giudizio",
  "numeri",
  "stati-nuovi",
  "ogni-quanto",
  "azioni-box",
  // the ingredients table (PAT-103), each row's open tile (his §241 (g))
  "ingredienti",
  // a box's title renamed on a long press (his §241 (e))
  "rinomina",
  // the 24-hour clock (his §244): a time field, the clock open
  "orologio",
  // «Ripeti»'s open block (PL-44): new, its hour open, a part of the day, one that repeats
  "ripeti",
  // the day's whole food (BD-46): open, all logged, a range, one value, empty, past 8.000, passed
  "tutta-la-giornata",
  // the values, one «da controllare» (FD-08)
  "da-controllare",
  "scelta",
  // an entry's note as a key of the actions row, empty and written (PAT-13 R9, Q-392 (a))
  "nota",
  // the barcode band (his §226): asking, found, nothing found
  "codice",
  // a list's head (VIS-110, his §233): its search, «+», a camera
  "nuovo",
  // the add tile (PAT-109): shut, and open with its chips and results
  "aggiungi-tile",
  // a collection (PAT-110): head, one band (types | sort keys), ten rows then «+2»
  "collezione",
  // the kit's own drop-down (PAT-111): a line's brand, the search, ten then «+3»
  "tendina",
  "stato",
  // a long list (PAT-40, his §239): ten rows, then «+4»
  "lista",
  // a food's brands and packs, a confezione's price its own tile (Q-437 (a), PAT-13 R4)
  "confezioni",
  // a row of things: each chip small, the one touched open (PAT-103, Q-646 (a), W-214)
  "toccata",
  // a meal's numbers not known, then known: the same drawing (W-56)
  "da-dire",
  // a value not known beside one known, piece by piece (PAT-103)
  "un-disegno",
  // the dock (PAT-99, his 29 Nov; Q-385 (a)): everything to do, the count typed, only the count left
  "dock",
  // a live activity's control (PAT-63, his §16): the strip, the foot in each state, the clock key
  "live",
  // the live screen of round K (PAT-63, W-111…W-113): head, chips, the two views, the foot
  "dal-vivo",
  // the four macros as ring tiles (W-46, VIS-50): kinds, a part picked, no zones by foods
  "anelli",
  "banda",
  "giorno-pezzi",
  // the page swipe (PAT-54, his §267 (e)): dragged to the next day
  "scorri",
  // the days of one thing (W-219): often, rare, both ends, a count, the month, a day opened
  "giorni",
  "pasto-box",
  "cosa-box",
  // the score open behind its door (VIS-43): the bar of points, what lost, what does not count
  "box-livello-2",
  "voto",
  // the visualization engine (MOD-56): three classes, each view asked by frame and level
  "motore",
];
const OPEN = ["altro", "conferma", "perche", "toast", "unisci"];

// Barlow has no «≈», «→», «↓»: each computer draws them with a font of its own, wider or thinner,
// and the text beside them moves. In the photos one font draws them everywhere: Geist, which `next`
// carries (W-280).
const SIGNS = fs.readFileSync(
  "node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf",
  "base64",
);
const FACES: [string, number[]][] = [
  ["Barlow", [400, 600]],
  ["Barlow Condensed", [400, 600, 700, 800]],
];
const sameSigns = async (page: Page) => {
  await page.addStyleTag({
    content: FACES.flatMap(([family, weights]) =>
      weights.map(
        (w) =>
          `@font-face { font-family: "${family}"; font-weight: ${w}; src: url(data:font/ttf;base64,${SIGNS}); unicode-range: U+2190-21FF, U+2248-2265; }`,
      ),
    ).join("\n"),
  });
  // settled, not all: the stand-in faces are a computer's own fonts, some absent
  await page.evaluate(async () => {
    await Promise.allSettled([...document.fonts].map((f) => f.load()));
  });
};

/**
 * Each photographed piece starts at a whole px: at a fraction its lines round another way, so a
 * piece above grown by half a px changed the photos of those below it (W-280).
 */
const wholePx = (page: Page, ids: string[]) =>
  page.evaluate((ids) => {
    const top = (el: HTMLElement) => el.getBoundingClientRect().y + window.scrollY;
    const all = ids
      .map((id) => document.getElementById(id)!)
      .sort((a, b) => top(a) - top(b));
    for (const el of all) {
      const now = parseFloat(getComputedStyle(el).marginTop);
      el.style.marginTop = now + Math.ceil(top(el)) - top(el) + "px";
    }
    return all
      .filter((el) => Math.abs(top(el) - Math.round(top(el))) > 0.02)
      .map((el) => el.id);
  }, ids);

/**
 * The gallery itself, with its scripts running: right after `goto` the page is often still its
 * loading drawing, the gallery hidden with no size. And three fields are drawn open by the
 * server, but a script lays each over its number: before it they stand over the keys beside them
 * (W-280). In the app a field opens by a hold or a tap, so its script is always there.
 */
const gallery = async (page: Page) => {
  await page.goto("/kit");
  await page.waitForFunction(() => {
    const fields = [...document.querySelectorAll<HTMLElement>(".k-misin")];
    return fields.length > 0 && fields.every((f) => f.style.left !== "");
  });
};

// The window is taller than every piece. For a taller one Chrome drops the phone for the time of the
// photo: the whole gallery, 38.000 px, is styled again as a computer's with a mouse, and back. On a
// slow runner one such frame takes up to 6 s, over the 5 a photo has: it, or the next one, failed.
const TALL = 1700;
const PARTS = 3;
for (let part = 0; part < PARTS; part++)
  test(`each piece of the gallery, ${part + 1} of ${PARTS} (PAT-94)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: page.viewportSize()!.width, height: TALL });
    await gallery(page);
    await sameSigns(page);
    // These photos are the pieces in place: the sticky bar and «Salva» would float over a section
    // as it scrolls into view. The room a grown criterion keeps for the dock is not theirs either.
    await page.addStyleTag({
      content:
        ".k-shell > .k-nav { visibility: hidden; } .k-formfoot { position: static; } html { scroll-padding: 0 !important; }",
    });
    expect(await wholePx(page, SECTIONS)).toEqual([]);
    const taller = await page.evaluate(
      ([ids, tall]) =>
        ids.filter((id) => document.getElementById(id)!.offsetHeight > tall),
      [SECTIONS, TALL] as const,
    );
    expect(taller, "raise TALL").toEqual([]);
    // soft: one run shows every piece that changed, not only the first (CI's images are then
    // taken from its artifact in one round, 25 Nov)
    for (const id of SECTIONS.filter((_, i) => i % PARTS === part))
      await expect.soft(page.locator("#" + id), id).toHaveScreenshot(`${id}.png`);
  });

/** Each piece's place and size in its own state's box: `[data-state]` in the gallery. */
const drawing = (page: Page, state: string, parts: Record<string, string>) =>
  page.locator(`[data-state="${state}"]`).evaluate((box, parts) => {
    const at = box.getBoundingClientRect();
    const of = (sel: string) =>
      [...box.querySelectorAll(sel)].map((e) => {
        const r = e.getBoundingClientRect();
        const n = [r.x - at.x, r.y - at.y, r.width, r.height];
        return n.map((x) => Math.round(x * 2) / 2).join(" ");
      });
    return {
      box: [[at.width, at.height].map(Math.round).join(" ")],
      ...Object.fromEntries(Object.entries(parts).map(([k, sel]) => [k, of(sel)])),
    } as Record<string, string[]>;
  }, parts);

const SKY = {
  head: ".k-chead-icon, .k-chead-say",
  tile: ".k-msky-scroll",
  columns: ".k-msky-col, .k-msky-bar, .k-msky-sym",
};
const RINGS = {
  cells: ".k-mcell.kcal, .k-ring-sq",
  icons: ".k-mcell.kcal > .k-glyph, .k-ring-sq svg",
  rings: ".k-ring-track",
  bar: ".k-mcell.kcal > .k-track",
};
const MEAL = {
  ...RINGS,
  icons: RINGS.icons + ", .k-sfact .k-glyph",
  ...SKY,
};
/** One state beside another of the same piece (PAT-103): what stands in the same place. */
const PAIRS: [string, string, Record<string, string>, shorter?: number][] = [
  // but its micros, one line until one is known (Q-688): what stands under them moves up
  ["asked", "known", { ...RINGS, numbers: ".k-ring-sq > .k-num" }, 95],
  // its bar starts after the number: a px or two apart with another's figures, or another font
  ["read-none", "read-known", { ...MEAL, bar: ".k-mcell.kcal" }],
  ["sky-waiting", "sky-landed", SKY],
  ["judge-none", "judge-known", { mark: ".k-st" }],
  ["view-none", "view-known", { name: ".k-thead, .nm", bar: ".k-tb" }],
];

test("one state, one drawing: only the line and the fill change (PAT-103, W-56)", async ({
  page,
}) => {
  await page.goto("/kit");
  for (const [one, other, parts, shorter = 0] of PAIRS)
    // again until the rings' entrance is over
    await expect(async () => {
      const [a, b] = [await drawing(page, one, parts), await drawing(page, other, parts)];
      for (const [what, boxes] of Object.entries(b))
        // there, and laid out: a page just loaded has every part at no size
        expect(boxes[0], `${other}: ${what}`).toMatch(/[1-9]\S*$/);
      const [w, h] = b.box![0]!.split(" ").map(Number);
      expect(a, `${one} as ${other}`).toEqual({ ...b, box: [`${w} ${h! - shorter}`] });
    }).toPass({ timeout: 5_000 });
});

test("an actions row in a box is never cut at its edge: the trash is whole (PAT-101)", async ({
  page,
}) => {
  await page.goto("/kit");
  const row = page.locator('[data-state="keys"] .k-actrow');
  // laid out first: a page just loaded has it at no width
  await expect.poll(() => row.evaluate((r) => r.clientWidth)).toBeGreaterThan(200);
  const cut = await row.evaluate((r) => [
    r.scrollWidth - r.clientWidth,
    r.scrollHeight - r.clientHeight,
  ]);
  expect(cut).toEqual([0, 0]);
});

test("each sheet and the toast open (PAT-23, PAT-73, PAT-51, PAT-74, PAT-18)", async ({
  page,
}) => {
  for (const o of OPEN) {
    await page.goto("/kit?aperto=" + o);
    await sameSigns(page);
    const shown = o === "toast" ? page.locator(".k-toastbar") : page.locator(".k-sheet");
    await expect(shown, o).toBeVisible();
    // soft: a look that changes them all says every one in one run
    await expect.soft(page, o).toHaveScreenshot(`open-${o}.png`);
    if (o === "toast") {
      // on <body>, fixed: a scroll never moves it (PAT-74; his W-130, kit ToastSlot)
      await expect(page.locator("body > .k-toasts .k-toastbar")).toBeVisible();
      const y = (await shown.boundingBox())!.y;
      await page.mouse.wheel(0, 600);
      await page.waitForTimeout(150);
      expect((await shown.boundingBox())!.y).toBe(y);
    }
  }
});

test("every target takes its own tap: nothing drawn over it (PRD-12, VIS-05)", async ({
  page,
}) => {
  // his 13 Dec: the passi's «+500» did nothing — the chip's 44 px touch layer lay over it
  await gallery(page);
  // before its late parts 43 targets are missing
  await galleryWhole(page);
  const { covered, checked } = await page.evaluate(() => {
    const covered: string[] = [];
    let checked = 0;
    for (const el of document.querySelectorAll<HTMLElement>(
      "button, [role=button], a[href]",
    )) {
      if (el.closest("[inert], [aria-hidden=true], nextjs-portal")) continue;
      el.scrollIntoView({ block: "center", inline: "center" });
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || getComputedStyle(el).visibility === "hidden")
        continue;
      checked++;
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      // a value being typed: the field lies over its own text (`data-under`), and only there
      const typed = el.matches("[data-under]") || !!el.querySelector("[data-under]");
      if (typed && top?.matches(".k-misin")) continue;
      if (!top || !(el === top || el.contains(top)))
        covered.push(
          `${el.className} «${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 40)}» under ${top?.className ?? "nothing"}`,
        );
    }
    return { covered, checked };
  });
  // The whole gallery was looked at: 892 targets on 31 Dec, 849 without its late parts, none in its
  // loading drawing. The margin lets a sample or two go; it stays over the count with a part missing.
  expect(checked).toBeGreaterThan(870);
  expect(covered).toEqual([]);
});

test("the ObjectPage (PAT-30), its top and its end above the bar", async ({ page }) => {
  // Two screens, not one full page: a full-page shot paints the sticky bar halfway down.
  await page.goto("/kit/oggetto");
  await sameSigns(page);
  await expect(page).toHaveScreenshot("oggetto.png");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect(page).toHaveScreenshot("oggetto-fine.png");
});
