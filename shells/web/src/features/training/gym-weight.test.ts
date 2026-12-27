// The gym's script stays the gym's (W-237): what the server reads of it names no client file, which
// every page that shows a session would load; and the box of a session over, a script of its own, is
// still in the page the server answers.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { expect, it, vi } from "vitest";
import { training } from "@/i18n/training";
import { Gym } from "./Gym";
import { exercise, part } from "./test-gym";

vi.mock("next/navigation", async (orig) => ({
  ...(await orig<object>()),
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

/** Every file of the gym a file runs, itself first. */
function reached(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  const text = readFileSync(join(import.meta.dirname, file), "utf8");
  for (const [, to] of text.matchAll(
    /^(?:import|export) (?!type )[^;]*?from "\.\/([\w-]+)";/gm,
  ))
    for (const f of [to + ".ts", to + ".tsx"])
      if (existsSync(join(import.meta.dirname, f))) reached(f, seen);
  return seen;
}
const client = (file: string) =>
  readFileSync(join(import.meta.dirname, file), "utf8").startsWith('"use client"');

it("what the server reads of the gym reaches no client file", () => {
  const read = ["session-score", "session-cube", "done-set", "gym-live", "present"];
  const all = new Set(read.flatMap((f) => [...reached(f + ".ts")]));
  expect(all).toContain("gym-control.ts");
  expect([...all].filter(client)).toEqual([]);
});

it("the server draws the box of a session over itself", async () => {
  const list = [exercise()];
  const { prelude } = await prerender(
    createElement(Gym, {
      session: {
        id: "s",
        entry: { title: "Schiena", type: "session" },
        startedAt: null,
        done: true,
        readiness: null,
        warmupRestS: 60,
        transitionS: 90,
        secPerRep: 3,
        before: [],
        cube: {
          parts: list.map(part),
          groups: [],
          sessions: [{ work: 0, today: true, parts: {} }],
          words: { done: "", plan: "", last: "" },
        },
        toAdd: [],
        routine: null,
      },
      exercises: list,
      catalog: [],
      actions: {},
    } as never),
  );
  const html = await new Response(prelude).text();
  expect(html).toContain(training.gym.resume);
});
