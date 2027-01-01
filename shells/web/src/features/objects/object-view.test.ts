// A thing deleted on its own page (W-216 (5)): its list takes the page's place in the history, and
// «Annulla» is the page's own toast, still there once the thing's view is gone.
import { afterEach, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }));
const said = vi.hoisted(() => [] as { text: string; undo?: () => unknown }[]);
vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));
vi.mock("next/navigation", () => ({ useRouter: () => router }));
vi.mock("@lifeos/kit", async (orig) => ({
  ...(await orig<object>()),
  sayPage: (text: string, undo?: () => unknown) =>
    void said.push({ text, ...(undo ? { undo } : {}) }),
}));

import { draw, leave } from "../../../../../packages/kit/src/test-react";
import { ObjectView } from "./ObjectView";

afterEach(() => {
  leave();
  said.length = 0;
  vi.clearAllMocks();
});

type Answer = { ok: true; undo: string } | { ok: false; refused: string; offer?: string };
/** The page of a food whose server answers so; its «Elimina» tapped. */
async function bin(run: (verb: string) => Answer) {
  const revert = vi.fn(async () => ({ ok: true as const, undo: null }));
  const view = draw(() =>
    ObjectView({
      ...{ back: { label: "Cibo", href: "/cibo/elenco" }, title: "Mela", meta: "" },
      ...{ fields: [], others: [], typeName: "cibo", verbs: ["delete"], archived: false },
      ...{ type: "food", id: "a", newHref: "/cibo/cibo/nuovo" },
      run: async (_t: string, _id: string, verb: string) => run(verb),
      revert,
    } as unknown as Parameters<typeof ObjectView>[0]),
  );
  const { onVerb } = (view.props.actions as { props: { onVerb: (v: string) => void } })
    .props;
  onVerb("delete");
  await vi.waitFor(() => expect(said).toHaveLength(1));
  await new Promise((r) => setTimeout(r));
  leave();
  return revert;
}

it("deleted: its list in the place of its page; «Annulla» outlives it", async () => {
  const revert = await bin(() => ({ ok: true, undo: "token" }));
  expect(router.replace.mock.calls).toEqual([["/cibo/elenco"]]);
  expect(router.push).not.toHaveBeenCalled();
  expect(await said[0]!.undo!()).toBe(true);
  expect(revert).toHaveBeenCalledWith("token");
  expect(router.refresh).toHaveBeenCalled();
});

it("used somewhere, so archived: its page stays", async () => {
  await bin((verb) =>
    verb === "delete"
      ? { ok: false, refused: "in_use", offer: "archive" }
      : { ok: true, undo: "token" },
  );
  expect(router.replace).not.toHaveBeenCalled();
  expect(router.refresh).toHaveBeenCalled();
});
