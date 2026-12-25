import { describe, expect, it } from "vitest";
import { askOnce } from "./ask-once";

type Asked = { id: string; lost: string[] };
type Held = { draft?: string; lost: { what: string; id: string }[] };

describe("a command kept till it is answered (ADR-0070)", () => {
  const start = () => {
    const kept = new Map<string, Held>([["d", { draft: "x", lost: [] }]]);
    const asked: Asked[] = [];
    const ask = (what: string, answer: "yes" | "no" | "lost") =>
      askOnce(kept, "d", { lost: [] }, what, async (by) => {
        asked.push(by);
        if (answer === "lost") throw new Error("no answer");
        return answer === "yes" ? "done" : null;
      });
    return { kept, asked, ask };
  };

  it("lost, the same again goes with the first id; answered, nothing is held", async () => {
    const { kept, asked, ask } = start();
    await expect(ask("a", "lost")).rejects.toThrow("no answer");
    expect(kept.get("d")).toMatchObject({ draft: "x", lost: [{ what: "a" }] });
    expect(await ask("a", "yes")).toBe("done");
    expect(asked[1]).toEqual(asked[0]);
    expect(kept.size).toBe(0);
  });

  it("another after a lost one is new and names it; a no leaves the lost as they were", async () => {
    const { kept, asked, ask } = start();
    await expect(ask("a", "lost")).rejects.toThrow();
    expect(await ask("b", "no")).toBeNull();
    expect(asked[1]!.id).not.toBe(asked[0]!.id);
    expect(asked[1]!.lost).toEqual([asked[0]!.id]);
    expect(kept.get("d")!.lost).toEqual([{ what: "a", id: asked[0]!.id }]);
  });
});
