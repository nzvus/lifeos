// The live gym's words grow out of their own tile (PAT-13, W-273 (4)): under its line, one at a
// time, the same tap shuts; the advice gives its room meanwhile. The voto too (W-273 (4),
// row 12). No DOM in node: the small React.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Grown } from "./grown";

vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  ...(small.it = await import("./test-react")).react,
  useId: () => "id",
}));
const small = vi.hoisted(() => ({ it: null as typeof import("./test-react") | null }));
const settle = () => new Promise((r) => setTimeout(r, 20));
type Props = Record<string, unknown>;

beforeEach(async () => {
  vi.resetModules();
  await import("react");
  vi.stubGlobal("window", small.it!.page);
  vi.stubGlobal("document", small.it!.page);
  await (await import("./inside-late")).loadInside();
});
afterEach(() => {
  small.it!.leave();
  vi.unstubAllGlobals();
});

/** What is drawn, in order: a growing tile by its key, a part by what it says, the advice, the key. */
function order(tree: unknown): string[] {
  if (Array.isArray(tree)) return tree.flatMap(order);
  const p = (tree as { props?: Props } | null)?.props;
  if (!p) return [];
  if ("grown" in p) return ["part of " + String(p["of"])];
  const own =
    "data-grow" in p
      ? [String(p["data-grow"])]
      : p["className"] === "k-liveadvice"
        ? ["advice"]
        : p["className"] === "k-livekeyrow"
          ? ["key"]
          : [];
  return [...own, ...order(p["children"])];
}
/** The part goes up into its tile, as the browser plays it. */
const partOf = (tree: unknown) =>
  small.it!.find(tree, (p) => "grown" in p)["grown"] as Grown;

describe("the foot's numbers", () => {
  const step = (key: string) => ({
    key,
    label: key,
    shown: "1",
    icon: "clock",
    about: key,
  });
  it("the words hang under their own line, before the next one; the advice goes and comes back", async () => {
    const { LiveSteps } = await import("./LiveRun");
    const draw = () =>
      small.it!.draw(() =>
        LiveSteps({
          label: "serie 1 di 3",
          steps: ["reps", "kg", "rest", "setup", "rir"].map(step),
          advice: { title: "recuperi −11", text: "tieni le pause" },
          children: null,
        }),
      );
    const tap = async (k: string) => {
      const t = small.it!.find(draw(), (p) => p["label"] === k && "tap" in p);
      (t["tap"] as () => void)();
      await settle();
      return order(draw()).join(" ");
    };
    draw();
    await settle();
    expect(order(draw()).join(" ")).toBe("reps kg rest setup rir advice key");
    expect(await tap("reps")).toBe("reps kg part of reps rest setup rir key");
    // the other of the same line, then one of another line: one part, moved
    expect(await tap("kg")).toBe("reps kg part of kg rest setup rir key");
    expect(await tap("rest")).toBe("reps kg rest setup part of rest rir key");
    expect(await tap("rir")).toBe("reps kg rest setup rir part of rir key");
    const grown = partOf(draw());
    grown.leave.current = () => grown.set(null);
    expect(await tap("rir")).toBe("reps kg rest setup rir advice key");
  });
});

it("the legend: a part under the three, one at a time", async () => {
  const { LiveKeys } = await import("./LiveRun");
  const draw = () =>
    small.it!.draw(() =>
      LiveKeys({
        done: "fatto",
        plan: "previsto",
        last: "l'ultima volta",
        about: { done: "chart:done", plan: "chart:plan", last: "chart:last" },
      }),
    );
  const tap = async (k: string) => {
    const t = small.it!.find(draw(), (p) => p["data-grow"] === k);
    (t["onClick"] as () => void)();
    await settle();
    return order(draw()).join(" ");
  };
  draw();
  await settle();
  expect(await tap("done")).toBe("done plan last part of chart:done");
  expect(await tap("last")).toBe("done plan last part of chart:last");
});

it("a block's head: its part right under it, after its «+N»", async () => {
  const { BlockHead } = await import("./LiveCard");
  const draw = () =>
    small.it!.draw(() =>
      BlockHead({
        icon: { icon: "target" },
        name: "Settimana",
        about: "chart:week",
        more: "+4",
      }),
    );
  draw();
  await settle();
  (small.it!.find(draw(), (p) => "data-grow" in p)["onClick"] as () => void)();
  await settle();
  expect(order(draw())).toEqual(["head", "part of chart:week"]);
});

const score = {
  value: 87,
  parts: [{ name: "progressi", score: 0.4, weight: 1 }],
  missing: [],
};

/** Every key and every part drawn, in order: a grown one starred, a part by its label. */
const drawn = (all: { props: Props }[]) =>
  all.flatMap(({ props: p }) =>
    "data-grow" in p
      ? [String(p["data-grow"]) + (String(p["className"]).includes("k-grown") ? "*" : "")]
      : "grown" in p && "label" in p
        ? ["part of " + String(p["label"])]
        : [],
  );

it("one thing open at a time: the voto grows in the head, and a number, the legend, the add shut it", async () => {
  const { LiveChips, LiveHead, LiveKeys, LiveSteps } = await import("./LiveRun");
  const { createElement: h } = await import("react");
  let added = 0;
  const step = { key: "kg", label: "kg", shown: "40", icon: "barbell", about: "load" };
  const keys = { done: "a", plan: "b", last: "c" };
  const page = small.it!.onPage(() => [
    h(LiveHead, { name: "Pull", score, scoreLabel: "Il voto", children: null }),
    h(LiveChips, {
      label: "x",
      chips: [],
      lit: null,
      pick: () => {},
      add: { label: "Aggiungi", onClick: () => (added += 1) },
    }),
    h(LiveKeys, { ...keys, about: keys }),
    h(LiveSteps, { label: "serie", steps: [step], children: null }),
  ]);
  const now = () => drawn(page.draw() as never).filter((x) => /\*|part/.test(x));
  const press = async (is: (p: Props) => boolean, how = "onClick") => {
    const el = page.draw().find((e) => is(e.props))!;
    (el.props[how] as () => void)();
    await settle();
    return now().join(" ");
  };
  page.draw();
  await settle();
  const head = () => press((p) => p["data-grow"] === "score");
  const number = () => press((p) => p["label"] === "kg" && "tap" in p, "tap");
  const legend = () => press((p) => p["data-grow"] === "done");
  expect(await head()).toBe("score* part of Il voto");
  expect(await number()).toBe("kg* part of kg");
  expect(await legend()).toBe("done* part of a");
  expect(await head()).toBe("score* part of Il voto");
  expect(await press((p) => p["aria-label"] === "Aggiungi")).toBe("");
  expect(added).toBe(1);
  page.leave();
});
