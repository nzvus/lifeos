import { describe, expect, it } from "vitest";
import { takenOn } from "./taken";

describe("the «assunzioni» taken on a day (PAT-99, Q-96)", () => {
  it("counts each done assunzione by its cibo; a previsto and a pasto do not count", () => {
    const entry = (key: string, status: string, itemId: string | null) => ({
      kind: { key },
      status,
      lines: [{ itemId }],
    });
    const taken = takenOn([
      entry("intake", "done", "caffe"),
      entry("intake", "done", "caffe"),
      entry("intake", "planned", "creatina"),
      entry("meal", "done", "caffe"),
      entry("intake", "done", null),
    ]);
    expect([...taken]).toEqual([["caffe", 2]]);
  });
});
