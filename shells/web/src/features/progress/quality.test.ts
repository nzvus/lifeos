import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { quality } from "@lifeos/core/engines/quality";
import { MissingDays } from "./MissingDays";
import { qualityBox } from "./quality";

describe("«Qualità dei dati» in words", () => {
  it("days with it, the missing ones, a unit slip with its entry", () => {
    const report = quality({
      entries: [
        { id: "a", day: "2026-10-20", value: 75.6 },
        { id: "b", day: "2026-10-21", value: 756 },
        { id: "c", day: "2026-10-23", value: 75.4 },
      ],
      window: { from: "2026-10-20", to: "2026-10-23" },
      expected: () => true,
      range: { min: 30, max: 250 },
    });
    const b = qualityBox({
      fam: "body",
      title: "Pesate",
      days: 4,
      report,
      show: (v) => v + " kg",
      dayOf: (id) => ({ a: "2026-10-20", b: "2026-10-21", c: "2026-10-23" })[id] ?? null,
    });
    expect(b.entry.value).toBe("3/4");
    expect(b.lines[0]!.days).toEqual(["22 ott"]);
    expect(b.entry.meta).toBe("Manca 1 giorno · 3 cose da guardare");
    expect(b.lines.map((l) => l.text)).toEqual([
      "Manca 1 giorno",
      "Valore fuori misura il 21 ott: 756 kg",
      "Salto strano il 21 ott: da 75.6 kg a 756 kg (forse l’unità sbagliata)",
      "Salto strano il 23 ott: da 756 kg a 75.4 kg (forse l’unità sbagliata)",
    ]);
    expect(b.lines[1]!.href).toBe("/voce/b");
  });

  it("every missing day is there, the last six seen and «+N» for the ones before (PAT-40)", () => {
    const b = qualityBox({
      fam: "body",
      title: "Pesate",
      days: 20,
      report: quality({
        entries: [{ id: "a", day: "2026-10-20", value: 75 }],
        window: { from: "2026-10-01", to: "2026-10-20" },
        expected: () => true,
      }),
      show: String,
      dayOf: () => null,
    });
    expect(b.lines[0]!.days).toHaveLength(19);
    const html = renderToStaticMarkup(createElement(MissingDays, b.lines[0]!));
    // how many is said once, in the box's own tile, never as loose words (VIS-111)
    expect(b.entry.meta).toBe("Mancano 19 giorni");
    expect(html).not.toContain("Mancano 19 giorni<");
    // a chip a day, the newest first, and «+N» the last chip of the same row
    expect([...html.matchAll(/<span>([^<]*)<\/span>/g)].map((m) => m[1])).toEqual(
      [19, 18, 17, 16, 15, 14].map((d) => d + " ott"),
    );
    expect(html).toMatch(/<div class="k-chips"[^>]*>.*>\+10<\/button><\/div>$/);
    expect(html).toContain("(ne restano 13)");
  });
});
