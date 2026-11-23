import { describe, expect, it } from "vitest";
import { withWhy } from "./meal-box";

describe("a food voto's criteria say what «Come valutiamo» says (his §195, §241 (h))", () => {
  it("each known criterion gets its words; an unknown one stays as it is", () => {
    const s = withWhy({
      value: 57,
      parts: [
        { key: "satiety", score: 5, weight: 11 },
        { key: "nope", score: 1, weight: 1 },
      ],
    });
    expect((s.parts[0] as { why?: string }).why).toMatch(/fame/);
    expect(s.parts[1]).toEqual({ key: "nope", score: 1, weight: 1 });
    expect(s.value).toBe(57);
  });
});
