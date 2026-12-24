// Q-503 (a), Q-505 (A): «the advised» hours as a strip on the clock's ruler, solid where sure.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClockPicker, advisedRuns } from "./ClockPicker";

const noop = () => {};
const r1 = (x: number) => Math.round(x * 10) / 10;
const said = (rs: ReturnType<typeof advisedRuns>) =>
  rs.map((r) => `${r.sure ? "sure" : "stima"} ${r1(r.left)}+${r1(r.width)}`);

describe("Q-505 (A) the advised strip under his bars", () => {
  it("a pasto on his 10 Dec: a sure E over the stime D and G (the ruler from 00)", () => {
    const runs = advisedRuns(
      [
        { from: 390, to: 455, sure: false }, // D 06:30–07:35
        { from: 513, to: 633, sure: true }, // E 08:33–10:33
        { from: 390, to: 1363, sure: false }, // G 06:30–22:43
      ],
      0,
    );
    expect(said(runs)).toEqual(["stima 27.1+8.5", "sure 35.6+8.3", "stima 44+50.7"]);
  });
  it("a span past midnight on a ruler from 18: one run, not split", () => {
    // the snack H 23:43–00:43 on a ruler that starts at 18:00
    expect(said(advisedRuns([{ from: 1423, to: 43, sure: true }], 18))).toEqual([
      "sure 23.8+4.2",
    ]);
  });
  it("draws the strip only when it has hours, and moves the bars over it", () => {
    const html = renderToStaticMarkup(
      <ClockPicker
        value="06:51"
        onSave={noop}
        onCancel={noop}
        reveal={false}
        advised={[{ from: 390, to: 943, sure: true }]}
      />,
    );
    expect(html).toContain('class="k-clock advised"');
    expect(html).toContain('<i class="sure"');
    const none = renderToStaticMarkup(
      <ClockPicker
        value="06:51"
        onSave={noop}
        onCancel={noop}
        reveal={false}
        advised={[]}
      />,
    );
    expect(none).not.toContain("k-clock-advised");
  });
  it("with no hour to pick (a part of the day, PL-44) only its keys are drawn", () => {
    const html = renderToStaticMarkup(
      <ClockPicker value={null} onSave={noop} onCancel={noop} reveal={false} timeless />,
    );
    expect(html).not.toContain("k-clock-ruler");
    expect(html).toContain("k-clock-save");
  });
});
