import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Field } from "./Field";
import { clockTime, typedTime } from "./TimeInput";

describe("TimeInput (VIS-86, his 24 Nov: 24 hours everywhere, never AM/PM)", () => {
  it("the digits become a clock as they are typed, the colon by itself", () => {
    expect(["1", "13", "130", "1305", "13055"].map(typedTime)).toEqual([
      "1",
      "13",
      "1:30",
      "13:05",
      "13:05",
    ]);
    // a digit deleted from «13:05» leaves «13:0», not «1:30»; a third digit re-masks
    expect(typedTime("13:0")).toBe("13:0");
    expect(typedTime("1:305")).toBe("13:05");
    expect(typedTime("ab")).toBe("");
  });

  it("leaving pads it to HH:MM, and says no to what is not a time of the day", () => {
    expect(clockTime("9:30")).toBe("09:30");
    expect(clockTime("930")).toBe("09:30");
    expect(clockTime("7")).toBe("07:00");
    expect(clockTime("23:59")).toBe("23:59");
    expect(clockTime("24:00")).toBeNull();
    expect(clockTime("12:60")).toBeNull();
    expect(clockTime("")).toBeNull();
  });

  it("a Field of a time is a text field with the number keypad, never the browser's picker", () => {
    const html = renderToStaticMarkup(
      <Field name="ora" label="Ora" type="time" defaultValue="13:05" />,
    );
    expect(html).not.toContain('type="time"');
    expect(html).toContain('inputMode="numeric"');
    expect(html).toContain('value="13:05"');
    expect(html).toContain('name="ora"');
  });
});
