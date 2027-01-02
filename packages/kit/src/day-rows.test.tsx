import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DayHours, type DayHoursData } from "./DayHours";
import { LaneKeys, LaneRow, waterGap } from "./day-rows";
import type { EnergyData } from "./energy";
import { waterSaid } from "./energy-says";

const E: EnergyData = {
  pasti: [],
  target: 2100,
  tone: "var(--heat-good)",
  spend: null,
  parts: [],
  range: null,
};
const H: DayHoursData = { from: 0, to: 1440, now: 780, meals: [], pieces: [], lanes: [] };

describe("The water's row (W-269 (1), Q-698)", () => {
  const water = {
    pts: [
      [0, 0, 0, 0, 0],
      [480, 0, 0, 0, 0],
      [480, 0, 0.5, 0, 0],
      [720, 0, 0.5, 0, 0],
      [720, 0.4, 0.5, 0, 0],
      [1200, 0.4, 0.5, 0, 0],
      [1200, 0.4, 0.5, 0.3, 0.25],
      [1440, 0.4, 0.5, 0.3, 0.25],
    ] as [number, number, number, number, number][],
    due: [
      [0, 0],
      [420, 0],
      [780, 1],
      [1410, 2.5],
      [1440, 2.5],
    ] as [number, number][],
    sd: 1.1,
  };
  const lanes = [
    {
      key: "sonno",
      name: "Sonno",
      glyph: { fam: "sleep" },
      spans: [{ from: 0, to: 420, fam: "sleep" }],
    },
    { key: "acqua", name: "Acqua", glyph: { fam: "drink", sub: "water" }, water },
  ];
  it("done in full, the plan hatched: food's green, drinks' blue; how far from due at now", () => {
    const h = renderToStaticMarkup(
      <svg>
        <LaneRow l={lanes[1]!} y={0} height={48} X={(m) => m} W={1440} now={H.now} />
      </svg>,
    );
    expect(h).toContain('class="wet fam-food"');
    expect(h).toContain('class="wet fam-drink"');
    expect(h).toContain('class="wet plan fam-food"');
    expect(h).toContain('class="wet plan fam-drink"');
    expect(h.match(/url\(#k-hours-hatch\)/g)).toHaveLength(2);
    expect(waterGap(water, H.now!)).toBe("−0,1\u00a0L");
    // none is shut: no line of shut ones
    const whole = renderToStaticMarkup(<DayHours d={{ ...H, lanes }} e={E} />);
    expect(whole).not.toContain("k-hours-away");
  });
  it("every row's icon is its key, which shuts it, or opens it again", () => {
    const keys = (open: boolean) =>
      renderToStaticMarkup(
        <LaneKeys of={lanes} heightOf={() => 22} open={open} onTurn={() => {}} />,
      );
    expect(keys(true).match(/nascondi la riga/g)).toHaveLength(2);
    expect(keys(true)).toContain('aria-expanded="true"');
    expect(keys(false).match(/mostra la riga/g)).toHaveLength(2);
  });
  it("says what was had by now, what is due, and then the plan", () => {
    const said = waterSaid(water, H);
    expect(said.title).toBe("Acqua fin qui 0,9\u00a0L");
    expect(said.text).toContain("previsto");
    expect(waterSaid(water, { ...H, now: null }).title).toContain("In tutto");
  });
});
