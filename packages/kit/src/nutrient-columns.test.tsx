/** A macro's kinds (PAT-13, W-251): a bare number, whose tap has nothing else to say, is typed on it too. */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MacroColumns } from "./NutrientColumns";

const kind = { key: "sugars", name: "Zuccheri", w: "40%", fill: "red", v: "6 g", raw: 6 };
const m = { key: "carbs", kinds: [{ ...kind, marks: [] }], sources: [] };
const html = (save?: () => Promise<null>) =>
  renderToStaticMarkup(
    <MacroColumns
      m={m as unknown as Parameters<typeof MacroColumns>[0]["m"]}
      {...(save ? { save } : {})}
    />,
  );

describe("a kind's number (PAT-13)", () => {
  it("is edited on a tap and on a hold, in its own button", () => {
    expect(html(async () => null)).toContain('class="k-misnum k-tap"');
  });
  it("is only read where nothing saves it", () => {
    expect(html()).not.toContain("k-misnum");
  });
});
