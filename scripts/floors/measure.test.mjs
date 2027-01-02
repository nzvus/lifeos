// The floors' measure, its pure parts (floors.md 4; W-185): what is sent, read back and counted.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { FAMILIES } from "./items.mjs";
import { code } from "./items-objects.mjs";
import { hourly, standIn } from "./stand-in.mjs";
import {
  actionBody,
  actionResult,
  formData,
  heldOf,
  median,
  routeFor,
  split,
  streamedEnd,
} from "./wire.mjs";
import { nowOf, together } from "./words.mjs";

const ROOT = path.resolve(import.meta.dirname, "../..");

describe("the measure's calls (W-185)", () => {
  it("writes plain arguments as JSON, an absent one as React does", () => {
    expect(actionBody(["a", 1, undefined, null])).toEqual({
      type: "text/plain;charset=UTF-8",
      body: '["a",1,"$undefined",null]',
    });
  });

  it("writes a form as a multipart body that reads back to its fields", async () => {
    const { type, body } = actionBody(["id", { n: 0 }, formData({ name: "è", kcal: 2 })]);
    const back = await new Response(body, {
      headers: { "content-type": type },
    }).formData();
    expect(JSON.parse(back.get("0"))).toEqual(["id", { n: 0 }, "$K1"]);
    expect([back.get("_1_name"), back.get("_1_kcal")]).toEqual(["è", "2"]);
  });

  it("reads an action's answer, a long text by its bytes and not its letters", () => {
    const long = "è\n1:x";
    const size = Buffer.byteLength(long).toString(16);
    const answer = `0:{"a":"$@1","f":""}\n2:T${size},${long}1:{"ok":true,"undo":"$2","was":"$undefined"}\n`;
    expect(actionResult(Buffer.from(answer))).toEqual({
      ok: true,
      undo: long,
      was: undefined,
    });
    expect(actionResult(Buffer.from('0:{"a":"$@1"}\n1:E{"digest":"9"}\n'))).toBe(
      'E{"digest":"9"}',
    );
  });

  it("takes the marks of a page's lists, each once and 16 at most", () => {
    const mark = (n) => `\\"m\\":\\"${String(n).padStart(12, "0")}\\"`;
    expect(heldOf(mark(1) + mark(1) + mark(2))).toBe("000000000001.000000000002");
    expect(
      heldOf(Array.from({ length: 20 }, (_, n) => mark(n)).join("")).split("."),
    ).toHaveLength(16);
  });

  it("counts reads, writes and a transaction's frame apart", () => {
    const sent = [
      "BEGIN",
      'select "id" from "entries"',
      'with x as (insert into "entries" values ($1) returning *) select * from x',
      'update "entries" set "note" = $1',
      "COMMIT",
    ];
    expect(split(sent)).toEqual({ all: 5, write: 2, frame: 2, read: 1 });
  });

  it("sees a redirect and a «not found» streamed inside a 200", () => {
    const end = (text, headers = {}) => streamedEnd({ headers, body: Buffer.from(text) });
    expect(end("NEXT_REDIRECT;replace;/oggi/2026-12-20;307;").to).toBe(
      "/oggi/2026-12-20",
    );
    expect(end("", { location: "/oggi" }).to).toBe("/oggi");
    expect(end("NEXT_HTTP_ERROR_FALLBACK;404").said).toContain("404");
    expect(end("<main>a page</main>")).toEqual({ to: "", said: "" });
  });

  it("a median is a number that was measured", () => {
    expect([median([3, 1, 2]), median([4, 1, 2, 3])]).toEqual([2, 2]);
  });

  it("finds the route of an address as Next does: a fixed segment before a variable one", () => {
    const routes = [
      "/",
      "/[area]/[[...day]]",
      "/[area]/elenco",
      "/oggi/[[...day]]",
      "/oggi/[type]/[id]",
      "/[area]/[type]/[id]",
      "/[area]/sessione/[id]",
    ];
    expect(routeFor("/", routes)).toBe("/");
    expect(routeFor("/cibo/elenco?vista=pasti", routes)).toBe("/[area]/elenco");
    expect(routeFor("/oggi/ciclo/x", routes)).toBe("/oggi/[type]/[id]");
    expect(routeFor("/oggi/2026-12-20", routes)).toBe("/oggi/[[...day]]");
    expect(routeFor("/cibo/pasto/x", routes)).toBe("/[area]/[type]/[id]");
    expect(routeFor("/corpo/sessione/x", routes)).toBe("/[area]/sessione/[id]");
    expect(routeFor("/a/b/c/d/e", routes)).toBe("/[area]/[[...day]]");
    expect(routeFor("/nowhere", ["/profilo"])).toBeUndefined();
  });
});

describe("the stand-ins for the outside services", () => {
  it("answers every hour of the days asked, a product for a code, nothing else", () => {
    expect(hourly("2026-12-19", "2026-12-20", ["uv_index"]).uv_index).toHaveLength(48);
    const off = standIn(
      "https://world.openfoodfacts.org/api/v2/product/2900000000001.json?fields=x",
    );
    expect(off.body.product.product_name_it).toContain("2900000000001");
    expect(standIn("https://example.com/").status).toBe(404);
  });

  it("makes codes that pass the check digit, one a call", async () => {
    const { isValidGtin } = await import("../../packages/core/src/food/barcode.ts");
    const codes = Array.from({ length: 8 }, (_, i) => code(i));
    expect(codes.every(isValidGtin)).toBe(true);
    expect(new Set(codes).size).toBe(8);
  });
});

describe("a measure in the ledger's words", () => {
  const one = {
    id: "x",
    statements: 8,
    write: 2,
    frame: 2,
    ms: 235.4,
    kb: 50.3,
    wholeKb: 702.5,
  };

  it("one row an item, its slowest case first, the lists held said only where they count", () => {
    const all = [
      { ...one, asked: "a note", outside: 0 },
      { ...one, asked: "a code", ms: 300, wholeKb: 50.4, heldKb: 9, outside: 1 },
    ];
    expect([...together(all).keys()]).toEqual(["x"]);
    expect(nowOf(all)).toBe(
      "8 statements (2 write, 2 BEGIN and COMMIT) · 300 ms · 50,3 KB back, 9 when the page it lands on was held too · 1 outside request (a local stand-in) — a code; " +
        "8 statements (2 write, 2 BEGIN and COMMIT) · 235 ms · 50,3 KB back with the page's lists held, 702,5 with none — a note",
    );
  });
});

describe("the items", () => {
  it("each is a row of the ledger, named once a case", () => {
    const rows = JSON.parse(
      fs.readFileSync(path.join(ROOT, "scripts/floors.json"), "utf8"),
    ).rows;
    const items = Object.values(FAMILIES).flat();
    expect(items.map((x) => x.id).filter((id) => !rows[id])).toEqual([]);
    const names = items.map((x) => `${x.id} ${x.case ?? ""}`);
    expect(new Set(names).size).toBe(names.length);
  });
});
