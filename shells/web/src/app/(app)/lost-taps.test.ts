// A tap that saves and whose answer never comes, or is a no, says so (the audit of 24 Dec, «a failed
// save says nothing»; its twins of 26 Dec): «Registra» on a saved meal, a ciclo's step skipped.
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WORDS } from "../../../../../packages/kit/src/words";
import { DayPlanBar } from "@/features/day/DayPlanBar";
import { LogRecipe } from "./[area]/[type]/[id]/log-recipe";

const seen = vi.hoisted(
  () =>
    ({ slots: [], n: 0, work: [] }) as {
      slots: { current: unknown }[];
      n: number;
      work: Promise<unknown>[];
      log?: (...a: unknown[]) => Promise<unknown>;
    },
);
vi.mock("react", async (orig) => {
  const slot = (first: unknown) => (seen.slots[seen.n++] ??= { current: first });
  return {
    ...(await orig<object>()),
    useState: (first: unknown) => {
      const s = slot(first);
      return [s.current, (v: unknown) => void (s.current = v)];
    },
    useRef: slot,
    useTransition: () => [
      false,
      (f: () => unknown) => void seen.work.push(Promise.resolve(f())),
    ],
  };
});
vi.mock("./[area]/[type]/[id]/recipe-actions", () => ({
  logRecipeNow: (...a: unknown[]) => seen.log!(...a),
}));

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
beforeEach(() => Object.assign(seen, { slots: [], work: [] }));

/** The screen drawn, its hooks from the first; every node of it. */
function nodes(screen: () => ReactNode) {
  seen.n = 0;
  const all: { props: Record<string, unknown> }[] = [];
  const texts: unknown[] = [];
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) return x.forEach(walk);
    if (!x || typeof x !== "object" || !("props" in x)) return void texts.push(x);
    const el = x as (typeof all)[number];
    all.push(el);
    texts.push(el.props["text"]);
    walk(el.props["children"]);
  };
  walk(screen());
  return { all, says: (w: string) => texts.includes(w) };
}
/** The first key tapped, its save waited for. */
async function tap(screen: () => ReactNode, prop: string) {
  const key = nodes(screen).all.find((n) => n.props[prop])!;
  (key.props[prop] as () => void)();
  await Promise.all(seen.work.splice(0));
}

describe("a tap that saves, with no answer", () => {
  const log = () => LogRecipe({ id: "m", label: "Registra" });
  const skip = (save: () => Promise<void>) => () =>
    DayPlanBar({
      steps: [{ cycleId: "c", label: "Spinta", skipped: false }],
      skip: save,
    });

  it("«Registra»: said, and tapped again it is the same meal, stored once", async () => {
    const asked = vi.fn(lost);
    seen.log = asked;
    await tap(log, "onClick");
    expect(nodes(log).says(WORDS.form.failed)).toBe(true);
    await tap(log, "onClick");
    const ids = (asked.mock.calls as unknown[][]).map((c) => c[1]);
    expect(ids[0]).toEqual(expect.any(String));
    expect(ids[1]).toBe(ids[0]);
  });

  it("«Registra» refused: said", async () => {
    seen.log = async () => false;
    await tap(log, "onClick");
    expect(nodes(log).says(WORDS.form.failed)).toBe(true);
  });

  it("a step skipped: said; done after, no longer", async () => {
    await tap(skip(lost), "onPress");
    expect(nodes(skip(lost)).says(WORDS.form.failed)).toBe(true);
    await tap(
      skip(async () => {}),
      "onPress",
    );
    expect(nodes(skip(lost)).says(WORDS.form.failed)).toBe(false);
  });
});
