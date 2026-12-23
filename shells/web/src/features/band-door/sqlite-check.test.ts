// The band's file, whole or not (W-233): from the header's own words, on made-up bytes.
import { describe, expect, it } from "vitest";
import { checkSqlite } from "./sqlite-check";

function file({ page = 4096, pages = 3, changes = 7, kept = true } = {}) {
  const bytes = new Uint8Array(page * pages);
  bytes.set(new TextEncoder().encode("SQLite format 3\0"));
  const head = new DataView(bytes.buffer);
  head.setUint16(16, page === 65536 ? 1 : page);
  head.setUint32(24, changes);
  head.setUint32(28, pages);
  head.setUint32(92, kept ? changes : changes - 1);
  return bytes;
}

describe("the file is one whole SQLite database (W-233)", () => {
  it("whole: its mark changes with its changes, and only then", () => {
    const a = checkSqlite(file());
    expect(a).toEqual({ ok: true, mark: "7/12288" });
    expect(checkSqlite(file())).toEqual(a);
    expect(checkSqlite(file({ changes: 8 }))).not.toEqual(a);
  });
  it("the largest page, written as 1", () => {
    expect(checkSqlite(file({ page: 65536, pages: 1 })).ok).toBe(true);
  });
  it("a view inside a larger buffer is read from its own start", () => {
    const big = new Uint8Array(100 + 12288);
    big.set(file(), 100);
    expect(checkSqlite(big.subarray(100)).ok).toBe(true);
  });
  it("cut anywhere: said, never read as whole", () => {
    const whole = file();
    for (const n of [1, 15, 16, 99, 100, 4096, 8192, 12287])
      expect(checkSqlite(whole.slice(0, n)), String(n)).toEqual({
        ok: false,
        why: "cut",
      });
    expect(checkSqlite(whole.slice(0, 0))).toEqual({ ok: false, why: "empty" });
  });
  it("a page count its last writer did not keep: whole pages are enough", () => {
    expect(checkSqlite(file({ kept: false }).slice(0, 8192)).ok).toBe(true);
    expect(checkSqlite(file({ kept: false }).slice(0, 8000)).ok).toBe(false);
  });
  it("another file", () => {
    const photo = new Uint8Array(5000).fill(0xff);
    expect(checkSqlite(photo)).toEqual({ ok: false, why: "foreign" });
    const odd = file();
    new DataView(odd.buffer).setUint16(16, 1000);
    expect(checkSqlite(odd)).toEqual({ ok: false, why: "foreign" });
  });
});
