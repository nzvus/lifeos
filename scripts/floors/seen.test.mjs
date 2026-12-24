// DT-64, W-183: the app's own timings, as medians a page, in the floor's ledger.
import { describe, expect, it } from "vitest";
import { LEAST, pageOf, seenOf } from "./seen.mjs";

const PAGES = [
  "/[area]/[[...day]]",
  "/[area]/[type]/[id]",
  "/[area]/elenco",
  "/[area]/sessione/[id]",
  "/oggi/[[...day]]",
  "/oggi/elenco",
  "/profilo",
];
const many = (n, t) =>
  Array.from({ length: n }, (_, i) => ({ ms: 100 + i * 10, bytes: 5000, ...t }));

describe("the waits the app timed, in the ledger (DT-64, W-183)", () => {
  it("an address goes to its own page's row, the plainest pattern first", () => {
    for (const [address, page] of [
      ["/oggi", "/oggi/[[...day]]"],
      ["/oggi/2026-12-07", "/oggi/[[...day]]"],
      ["/oggi/elenco", "/oggi/elenco"],
      ["/cibo/elenco?q=x", "/[area]/elenco"],
      ["/corpo/sessione/abc", "/[area]/sessione/[id]"],
      ["/cibo/cibo/abc", "/[area]/[type]/[id]"],
      ["/cibo", "/[area]/[[...day]]"],
      ["/a/b/c/d/e", "/[area]/[[...day]]"],
    ])
      expect([address, pageOf(address, PAGES)]).toEqual([address, page]);
    expect(pageOf("/nowhere", ["/profilo"])).toBeNull();
  });

  it("a median a kind and a device; too few waits, or bytes not read, say nothing", () => {
    const phone = { path: "/oggi", device: "phone" };
    expect(
      seenOf(
        [
          ...many(LEAST + 1, { ...phone, kind: "load" }),
          ...many(LEAST, { ...phone, kind: "tap", bytes: null }),
          ...many(LEAST - 1, { ...phone, kind: "move" }),
          ...many(LEAST, { path: "/profilo", device: "computer", kind: "load" }),
        ],
        PAGES,
      ),
    ).toEqual({
      "/oggi/[[...day]]": "phone: load 140 ms, 5 KB; tap 130 ms",
      "/profilo": "computer: load 130 ms, 5 KB",
    });
  });
});
