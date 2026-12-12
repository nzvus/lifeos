import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ClockPicker, clockDay, parseClock, typedClock } from "./ClockPicker";
import { Field } from "./Field";

const noop = () => {};

describe("The one clock (VIS-86, Q-493 C3 «Sull'ora»: a ruler of his day, the time on the line)", () => {
  it("reads only a real time of the day", () => {
    expect(parseClock("21:45")).toEqual([21, 45]);
    expect(parseClock("24:00")).toBeNull();
    expect(parseClock("9:30")).toBeNull();
    expect(parseClock(null)).toBeNull();
  });

  it("types a time as he writes it: 7, 0730, 7:30, 07.30", () => {
    expect(typedClock("7")).toBe(420);
    expect(typedClock("0730")).toBe(450);
    expect(typedClock("7:30")).toBe(450);
    expect(typedClock("07.30")).toBe(450);
    expect(typedClock("24")).toBeNull();
    expect(typedClock("7:75")).toBeNull();
    expect(typedClock("sette")).toBeNull();
  });

  it("puts a night in the ruler's middle: it starts 12 h from his peak, the middle half lit", () => {
    const bed = Array.from({ length: 24 }, (_, h) => ({ 23: 0.5, 0: 1, 1: 0.5 })[h] ?? 0);
    const d = clockDay(bed);
    expect(d.from).toBe(12); // 12 … 00 … 12: the night not split
    expect(d.bars[12]).toBe(1); // 00:00, his peak, the tallest
    expect(
      d.lit.map((x, i) => (x ? (i + d.from) % 24 : -1)).filter((h) => h >= 0),
    ).toEqual([0]);
    const wide = Array.from({ length: 24 }, (_, h) => (h >= 8 && h <= 11 ? 1 : 0));
    const w = clockDay(wide);
    expect(w.lit.filter(Boolean)).toHaveLength(2); // 9 and 10: the middle half of four hours
    expect(clockDay(undefined)).toEqual({ from: 0, bars: [], lit: [] });
  });

  it("opens on his time on the line, the day's hours, then save · no time · cancel", () => {
    const band = Array.from({ length: 24 }, (_, h) => (h === 10 ? 1 : 0));
    const html = renderToStaticMarkup(
      <ClockPicker
        value="21:45"
        band={band}
        onSave={noop}
        onClear={noop}
        onCancel={noop}
      />,
    );
    expect(html).toContain('role="slider"');
    expect(html).toContain('aria-valuetext="21:45"');
    expect(html).toMatch(/k-clock-at k-editable[^>]*>21:45</);
    expect(html.match(/<i /g)).toHaveLength(24);
    expect(html).toContain('aria-label="15 minuti prima"');
    expect(html.indexOf('aria-label="Salva"')).toBeLessThan(
      html.indexOf('aria-label="Senza orario"'),
    );
    expect(html.indexOf('aria-label="Senza orario"')).toBeLessThan(
      html.indexOf('aria-label="Annulla"'),
    );
    expect(html).not.toMatch(/AM|PM/);
  });

  it("with no band, the day from 00 and no bars; a span's end has no «Senza orario»", () => {
    const html = renderToStaticMarkup(
      <ClockPicker value="07:00" onSave={noop} onCancel={noop} />,
    );
    expect(html).not.toContain("k-clock-sky");
    expect(html).toContain(">00<");
    expect(html).not.toContain("Senza orario");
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
