/**
 * scripts/band/open.ts — Gadgetbridge's export opened on the PC (W-233, Q-624 (a)): the small
 * adapter outside `core/band`, which holds no SQLite and no Node. The file is copied first and
 * the copy opened (`immutable`, read-only), so nothing here touches the phone's file; the copy
 * is checked whole before a row is read, since the phone streams the export into its place and
 * Syncthing may bring half of one: a cut file is refused with its reason.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { DatabaseSync } from "node:sqlite";
import {
  BAND_TABLES,
  bandMissing,
  bandQuery,
  type BandRows,
} from "../../packages/core/src/band";

export type Opened = { ok: true; rows: BandRows } | { ok: false; why: string };

/** The size the file says it has, from its first 100 bytes (sqlite.org/fileformat §1.3). */
function saidSize(file: string): number | null {
  const head = Buffer.alloc(100);
  const fd = fs.openSync(file, "r");
  try {
    if (fs.readSync(fd, head, 0, 100, 0) < 100) return null;
  } finally {
    fs.closeSync(fd);
  }
  if (head.toString("latin1", 0, 16) !== "SQLite format 3\0") return null;
  const page = head.readUInt16BE(16);
  return (page === 1 ? 65536 : page) * head.readUInt32BE(28);
}

export function openBand(source: string): Opened {
  if (!fs.existsSync(source)) return { ok: false, why: "no file there" };
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lifeos-band-"));
  try {
    const file = path.join(dir, "band.db");
    fs.copyFileSync(source, file);
    const said = saidSize(file);
    const size = fs.statSync(file).size;
    if (said === null)
      return { ok: false, why: "not a SQLite file, or its start is cut" };
    if (said !== size)
      return { ok: false, why: `cut: ${size} bytes of the ${said} it says it has` };
    const url = pathToFileURL(file);
    url.search = "?mode=ro&immutable=1";
    const db = new DatabaseSync(url, { readOnly: true });
    try {
      const whole = db.prepare("pragma quick_check(1)").get() as Record<string, unknown>;
      if (whole["quick_check"] !== "ok") return { ok: false, why: "damaged inside" };
      const missing = bandMissing((table) =>
        db
          .prepare(`pragma table_info("${table}")`)
          .all()
          .map((c) => String(c["name"])),
      );
      if (missing.length)
        return { ok: false, why: "another schema, without " + missing.join(", ") };
      const list = (name: keyof typeof BAND_TABLES) => db.prepare(bandQuery(name)).all();
      const rows = {
        devices: list("devices"),
        minutes: list("minutes"),
        days: list("days"),
        nights: list("nights"),
      } as unknown as BandRows;
      return { ok: true, rows };
    } catch (e) {
      return { ok: false, why: "not read: " + (e as Error).message };
    } finally {
      db.close();
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}
