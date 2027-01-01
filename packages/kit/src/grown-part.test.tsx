// A grown tile is one area where all is tiles (PAT-13; `kinds.md` 9, the user's pick of 26 Dec, way B).
import fs from "node:fs";
import path from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AboutWords } from "./About";
import { afterName } from "./after-name";
import { AboutTiles, GrownPart, SourceTiles } from "./GrownPart";

const words = {
  "nutrient:vitE": {
    name: "Vitamina E",
    what: "Serve a: proteggere i grassi delle cellule. Sta in: oli, semi.",
    says: [
      ["serve a", "proteggere i grassi delle cellule"],
      ["sta in", "oli, semi"],
    ],
    touches: "Il cielo dei micro del giorno.",
    source: "EFSA",
  },
  "group:meat": { what: "Carni, per 100 g.", touches: "" },
} as const;
const options = ["etichetta", "tabella", "stima"].map((label) => ({
  value: label,
  label,
}));
const draw = (of: string, title: string, word?: string, headSays = false) =>
  renderToStaticMarkup(
    <AboutWords words={words}>
      <GrownPart label={title}>
        <AboutTiles of={of} title={title} whole />
        <SourceTiles
          from={{
            word,
            choose: { label: "Da dove", value: "stima", options, save: async () => null },
          }}
          headSays={headSays}
          onShut={() => {}}
        />
      </GrownPart>
    </AboutWords>,
  );
const read = (html: string) =>
  [...html.matchAll(/<span class="k-readtile"><b>(.*?)<\/b> (.*?)<\/span>/g)].map((m) => [
    m[1],
    m[2],
  ]);

describe("what a grown tile shows", () => {
  it("each half of its «cos'è» in its own tile, with its name; no loose text", () => {
    const html = draw("nutrient:vitE", "Vitamina E", "stima");
    expect(read(html)).toEqual([
      ["serve a", "proteggere i grassi delle cellule"],
      ["sta in", "oli, semi"],
      ["conta in", "il cielo dei micro del giorno"],
      ["fonte", "EFSA"],
    ]);
    // take the tiles away: nothing is left written
    const loose = html
      .replace(/<span class="k-readtile">.*?<\/span>/g, "")
      .replace(/<button.*?<\/button>/g, "")
      .replace(/<[^>]*>/g, "");
    expect(loose).toBe("");
  });
  it("a text of one piece has the thing's name; a portion's says no «per 100 g»", () => {
    expect(read(draw("group:meat", "Carne", "stima"))).toEqual([["Carne", "carni"]]);
  });
  it("the source said once: by the marked choice, else by a tile or by its head", () => {
    expect(draw("group:meat", "Carne", "stima").match(/stima/g)).toHaveLength(1);
    expect(read(draw("group:meat", "Carne", "tuo"))).toContainEqual(["numero", "tuo"]);
    expect(draw("group:meat", "Carne", "tuo", true)).not.toContain("tuo");
  });
  it("after a name a text starts small, but a sign's letters stay", () => {
    expect(
      ["Oli, semi.", "L’una e l’altra.", "DIAAS 100", "«Voto»."].map(afterName),
    ).toEqual(["oli, semi", "l’una e l’altra", "DIAAS 100", "«Voto»"]);
  });
});

// Seen on the built page, 27 Dec: a box's own rules won, the tile's ground was cut 4 px over its area.
// The corner under the tile: measured in a browser, "a tile joined to the part under it" in e2e/layout.spec.ts.
describe("the grown tile and its area are one, in a box too (PAT-13)", () => {
  const css = fs.readFileSync(
    path.resolve(import.meta.dirname, "../styles/kit.css"),
    "utf8",
  );
  it("a row of facts keeps the room for the ground over its box's `padding: 0`", () => {
    expect(css).toMatch(
      /:is\(\.k-facts, \.k-kinrow, \.k-statorow, \.k-livechips\)\.grown:is\([^{]*\) \{[^}]*padding-bottom: var\(--bridge/,
    );
  });
});

describe("one piece alone draws a grown part (W-273)", () => {
  const root = path.resolve(import.meta.dirname, "../../..");
  const files = ["packages/kit/src", "shells/web/src"].flatMap((dir) =>
    fs
      .readdirSync(path.join(root, dir), { recursive: true, encoding: "utf8" })
      .filter((f) => /\.tsx?$/.test(f) && !/\.test\.tsx?$|testing\//.test(f))
      .map((f) => dir + "/" + f),
  );
  // its comments out: what a file says of the part is not drawing it
  const holding = (rx: RegExp) =>
    files.filter((f) =>
      rx.test(
        fs
          .readFileSync(path.join(root, f), "utf8")
          .replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ""),
      ),
    );

  it("its class and its move are written in `GrownPart` and nowhere else", () => {
    expect(holding(/className=[^>]*k-grownpart|["'`]k-grownpart/)).toEqual([
      "packages/kit/src/GrownPart.tsx",
    ]);
    expect(holding(/useGrowing\(grown\)/)).toEqual(["packages/kit/src/GrownPart.tsx"]);
  });
});
