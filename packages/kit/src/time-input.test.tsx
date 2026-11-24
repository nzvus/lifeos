import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClockPicker, dialPick, parseClock } from "./ClockPicker";
import { Field } from "./Field";

const noop = () => {};

describe("The 24-hour clock (VIS-86, his 24 Nov §244: two rings 0–23, then 0–59, three tiles)", () => {
  it("a finger's place on the dial is an hour (inner ring 12–23) or a minute", () => {
    const r = 100;
    expect(dialPick("h", 0, -80, r)).toBe(0); // top, outer
    expect(dialPick("h", 0, -40, r)).toBe(12); // top, inner
    expect(dialPick("h", 80, 0, r)).toBe(3); // right, outer
    expect(dialPick("h", -40, 0, r)).toBe(21); // left, inner
    expect(dialPick("h", 0, 80, r)).toBe(6);
    expect(dialPick("m", 80, 0, r)).toBe(15);
    expect(dialPick("m", 0, 80, r)).toBe(30);
    expect(dialPick("m", -1, -80, r)).toBe(0); // just left of the top is 60 = 0
  });

  it("reads only a real time of the day", () => {
    expect(parseClock("21:45")).toEqual([21, 45]);
    expect(parseClock("24:00")).toBeNull();
    expect(parseClock("9:30")).toBeNull();
    expect(parseClock(null)).toBeNull();
  });

  it("opens on the hours: 24 numbers, the picked one on, then save · no time · cancel", () => {
    const html = renderToStaticMarkup(
      <ClockPicker value="21:45" onSave={noop} onClear={noop} onCancel={noop} />,
    );
    expect(html.match(/k-dial-n /g)).toHaveLength(24);
    expect(html.match(/k-dial-n inner/g)).toHaveLength(12);
    expect(html).toMatch(/k-dial-n inner on[^>]*>21</);
    expect(html).toContain('aria-label="Salva"');
    expect(html.indexOf('aria-label="Salva"')).toBeLessThan(
      html.indexOf('aria-label="Senza orario"'),
    );
    expect(html.indexOf('aria-label="Senza orario"')).toBeLessThan(
      html.indexOf('aria-label="Annulla"'),
    );
    expect(html).not.toMatch(/AM|PM/);
  });

  it("a Field of a time is the time on a button and a hidden value, never the browser's picker", () => {
    const html = renderToStaticMarkup(
      <Field name="ora" label="Ora" type="time" defaultValue="13:05" />,
    );
    expect(html).not.toContain('type="time"');
    expect(html).toContain('type="hidden" name="ora" value="13:05"');
    expect(html).toContain(">13:05<");
    expect(html).not.toContain("k-clock");
  });
});
