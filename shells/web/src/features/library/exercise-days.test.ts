// The esercizio's box and its days (W-219 (6)): the day opened picks its session, and the one shown
// already, picked again, stays drawn (27 Dec: its place waited for ever).
import { createElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { onPage } from "../../../../../packages/kit/src/test-react";
import { drawnOf } from "./thing-day";
import { usePickedView } from "./picked-view";

vi.mock("react", async (real) => ({
  ...(await real<typeof import("react")>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));

describe("the session a day draws", () => {
  it("an esercizio's is the session that holds it", () => {
    const part = {
      ...{ key: "x", state: "done" as const, keys: [], minute: 600, part: null },
      ...{ blockId: null, inside: { id: "session", name: "Push" } },
    };
    const read = { parts: [part], keys: [], put: null, puts: "done" as const };
    const on = { day: "2026-12-15", today: "2026-12-16" };
    expect(drawnOf(read, on)).toEqual({ use: "session" });
  });

  it("picked again it stays, another is read", async () => {
    const read = vi.fn(async (id?: string) => id ?? null);
    let now!: ReturnType<typeof usePickedView<string>>;
    const Box = () => {
      now = usePickedView<string>(read, { first: "a", needsPick: true });
      return null;
    };
    const page = onPage(() => createElement(Box));
    const settle = async () => {
      for (let i = 0; i < 4; i++) {
        page.draw();
        await new Promise((r) => setImmediate(r));
      }
      page.draw();
    };
    page.draw();
    now.setOpen(true);
    await settle();
    expect(now.view).toBe("a");
    now.pick("a");
    await settle();
    expect(now.view).toBe("a");
    now.pick("b");
    await settle();
    expect(now.view).toBe("b");
    page.leave();
  });
});
