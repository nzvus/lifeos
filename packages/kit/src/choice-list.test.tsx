import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChoiceList, choiceRows } from "./ChoiceList";

const marche = Array.from({ length: 12 }, (_, i) => ({
  value: "m" + i,
  label:
    ["Barilla", "De Cecco", "Rummo", "Garofalo", "Voiello", "Divella"][i % 6] + " " + i,
}));
const html = (options = marche, none?: string) =>
  renderToStaticMarkup(
    <ChoiceList
      label="Marca"
      value="m2"
      options={options}
      {...(none !== undefined ? { none } : {})}
      save={async () => null}
      onShut={() => {}}
    />,
  );

describe("ChoiceList (PAT-111: no system drop-down, the app's own)", () => {
  it("no <select>: a column of the app's tiles, the current one marked", () => {
    const h = html();
    expect(h).not.toContain("<select");
    expect(h).toContain("k-choiceopt");
    expect(h).toMatch(/k-choiceopt on" aria-pressed="true"[^>]*>Rummo 2/);
  });

  it("10 then «+10» (PAT-40); a search at the head past 10", () => {
    const h = html();
    expect(h.match(/k-choiceopt/g)).toHaveLength(10);
    expect(h).toContain("+2");
    expect(h).toContain('type="search"');
    expect(html(marche.slice(0, 10))).not.toContain('type="search"');
  });

  it("the caller's order; the «none» first; typed, the one matcher (PAT-41)", () => {
    expect(choiceRows(marche.slice(0, 3), "", "—").map((o) => o.label)).toEqual([
      "—",
      "Barilla 0",
      "De Cecco 1",
      "Rummo 2",
    ]);
    // one typo forgiven
    expect(choiceRows(marche, "garofolo").map((o) => o.value)).toEqual(["m3", "m9"]);
  });
});
