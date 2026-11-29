import { describe, expect, it } from "vitest";
import { takenOn } from "./taken";

describe("the «assunzioni» taken on a day (PAT-99, Q-96)", () => {
  it("counts each done assunzione by its cibo; a previsto and a pasto do not count", () => {
    const voce = (key: string, status: string, itemId: string | null) => ({
      kind: { key },
      status,
      lines: [{ itemId }],
    });
    const taken = takenOn([
      voce("intake", "done", "caffe"),
      voce("intake", "done", "caffe"),
      voce("intake", "planned", "creatina"),
      voce("meal", "done", "caffe"),
      voce("intake", "done", null),
    ]);
    expect([...taken]).toEqual([["caffe", 2]]);
  });
});
