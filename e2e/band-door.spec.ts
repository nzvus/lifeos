// The trial `/prova-banda` (W-233; deleted with it): the file chosen once is read again by the
// page alone, and nothing leaves the page. The picker cannot be driven: it gives a made-up file of
// the browser's own private folder, whose handle is kept as a real one.
import { chromium, expect, test as base, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// A profile on disk, as a phone's: in a private context Chromium 153 (CI's) dies whole when a
// page reads a file's handle back from IndexedDB, on any page (23 Dec; Chrome 159 does not).
const test = base.extend({
  context: async ({ baseURL, viewport, colorScheme, userAgent, storageState }, use) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "band-door-"));
    const context = await chromium.launchPersistentContext(dir, {
      baseURL: baseURL!,
      viewport,
      colorScheme,
      userAgent: userAgent!,
    });
    const signedIn = JSON.parse(fs.readFileSync(storageState as string, "utf8"));
    await context.addCookies(signedIn.cookies);
    await use(context);
    await context.close();
    fs.rmSync(dir, { recursive: true, force: true });
  },
});

type Stub = { hours?: number; permission?: "prompt"; api?: false; bytes?: number };

/** From the next load on: the clock moved, the permission, the picker, the file's length. */
async function stub(page: Page, s: Stub) {
  await page.addInitScript((s) => {
    const real = Date.now.bind(Date);
    Date.now = () => real() + (s.hours ?? 0) * 3600_000;
    const w = window as unknown as Record<string, unknown>;
    if (s.api === false) {
      delete w.showOpenFilePicker;
      return;
    }
    const door = FileSystemFileHandle.prototype as unknown as Record<string, unknown>;
    door.queryPermission = async () => s.permission ?? "granted";
    door.requestPermission = async () => "granted";
    w.showOpenFilePicker = async () => {
      const page = 4096;
      const bytes = new Uint8Array(page * 380);
      bytes.set(new TextEncoder().encode("SQLite format 3\0"));
      const head = new DataView(bytes.buffer);
      head.setUint16(16, page);
      for (const at of [24, 92]) head.setUint32(at, 7);
      head.setUint32(28, 380);
      const dir = await navigator.storage.getDirectory();
      const file = await dir.getFileHandle("made-up.db", { create: true });
      const out = await file.createWritable();
      await out.write(bytes.slice(0, s.bytes ?? bytes.length));
      await out.close();
      return [file];
    };
  }, s);
}
const pick = (page: Page) =>
  page.getByRole("button", { name: "Scegli il file della smartband" }).click();
const openings = (page: Page) =>
  page.getByRole("list", { name: "Aperture" }).getByRole("listitem");

test("chosen once, read alone three times over two days; nothing is sent (W-233)", async ({
  page,
}) => {
  await stub(page, {});
  await page.goto("/prova-banda");
  await expect(page.getByText("Resta sul telefono")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const sent: string[] = [];
  page.on("request", (r) => sent.push(r.method() + " " + r.url()));
  await pick(page);
  await expect(openings(page)).toHaveCount(1);
  // the page put away, as when the picker covers it: a beacon would go now
  await page.evaluate(() => {
    Object.defineProperty(document, "visibilityState", { value: "hidden" });
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new Event("pagehide"));
  });
  await page.waitForTimeout(1500);
  expect(sent, "requests while choosing and reading").toEqual([]);

  await page.reload();
  await expect(page.getByText("Non conta: è passata meno di un’ora")).toBeVisible();
  await expect(openings(page)).toHaveCount(1);
  await stub(page, { hours: 2 });
  await page.reload();
  await expect(openings(page)).toHaveCount(2);
  await stub(page, { hours: 26 });
  await page.reload();
  await expect(openings(page)).toHaveCount(3);
  await expect(page.getByText("sì, Chrome riapre il file da solo")).toBeVisible();
});

test("asked again: said, listed, and the file read after the yes (W-233)", async ({
  page,
}) => {
  await stub(page, {});
  await page.goto("/prova-banda");
  await pick(page);
  await expect(openings(page)).toHaveCount(1);
  await stub(page, { hours: 2, permission: "prompt" });
  await page.reload();
  await page.getByRole("button", { name: "Riapri il file" }).click();
  await expect(openings(page).nth(1)).toContainText("chiesto di nuovo");
  await expect(
    page.getByText("no, Chrome ha chiesto di nuovo 1 volta su 2"),
  ).toBeVisible();
});

test("a file cut halfway and a browser with no picker have their own words (W-233)", async ({
  page,
}) => {
  await stub(page, { bytes: 5000 });
  await page.goto("/prova-banda");
  await pick(page);
  await expect(page.getByText("Il file è a metà")).toBeVisible();
  await expect(page.getByRole("button", { name: "Rileggi il file" })).toBeVisible();
  await stub(page, { api: false });
  await page.reload();
  await expect(page.getByText("Questo browser non sa riaprire un file")).toBeVisible();
});
