import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Box } from "./Box";
import { ShutBox } from "./ThingBox";
import { stops } from "./SecondLine";

describe("one head for every box (PAT-102, PAT-105, VIS-111)", () => {
  const entry = { fam: "body", title: "Peso", value: "66,2 kg" };
  const head = (html: string) =>
    /<div class="k-top.*?(?=<div class="k-reveal|$)/.exec(html)![0];
  it("a plain row and the Library's shut row draw the same head", () => {
    const plain = renderToStaticMarkup(<Box density="row" rail={false} entry={entry} />);
    const shut = renderToStaticMarkup(<ShutBox entry={entry} />);
    const parts = (h: string) =>
      [...head(h).matchAll(/class="([^"]*)"/g)].map((m) => m[1]);
    expect(parts(plain)).toEqual(parts(shut));
    expect(plain).toMatch(/class="k-box body bands says"/);
    expect(shut).not.toMatch(/k-box[^"]* says/);
  });
  it("its second line is a tile of the head, whole in the page as it is sent", () => {
    const html = renderToStaticMarkup(
      <Box density="row" rail={false} entry={{ ...entry, meta: "a digiuno · 07:40" }} />,
    );
    expect(html).toContain(
      '<span class="k-meta k-sub"><span>a digiuno · 07:40</span></span>',
    );
  });
});

describe("where a long second line may stop", () => {
  it("after a fact, a sentence or an item, never inside a number", () => {
    const text = "sotto lunedì 14 (7.474), martedì 15 (6,7) · poi 0,35 kg/sett. · fine";
    expect(stops(text).map((i) => text.slice(0, i))).toEqual([
      "sotto lunedì 14 (7.474)",
      "sotto lunedì 14 (7.474), martedì 15 (6,7)",
      "sotto lunedì 14 (7.474), martedì 15 (6,7) · poi 0,35 kg/sett.",
    ]);
  });
});
