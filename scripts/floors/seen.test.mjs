// DT-64, W-183: the app's own timings, as medians a page, in the floor's ledger.
import { describe, expect, it } from "vitest";
import { LEAST, seenOf } from "./seen.mjs";

const PAGES = ["/[area]/[[...day]]", "/oggi/[[...day]]", "/profilo"];
const many = (n, t) =>
  Array.from({ length: n }, (_, i) => ({ ms: 100 + i * 10, bytes: 5000, ...t }));

describe("the waits the app timed, in the ledger (DT-64, W-183)", () => {
  it("a cycle opened under Oggi is in the row of the page that answers it", () => {
    const pages = ["/[area]/ciclo/[id]", "/oggi/[type]/[id]"];
    const tap = { path: "/oggi/ciclo/x", device: "phone", kind: "tap" };
    expect(Object.keys(seenOf(many(LEAST, tap), pages))).toEqual(["/oggi/[type]/[id]"]);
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
