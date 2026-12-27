// Today has one «+» right after now, for what is still to come (W-283 (4), planning.md G1): whatever
// stands there, its minute is after now, so what it puts is planned (MOD-15).
import { afterEach, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("../../../../../packages/kit/src/test-react")).react,
}));

import { draw, leave } from "../../../../../packages/kit/src/test-react";
import type { ReactElement } from "react";
import { EmptyTime, OnRail } from "@lifeos/kit";
import { Timeline, type Part } from "./Timeline";

afterEach(() => leave());
const parts: Part[] = [
  { name: "Mattina", from: 240, to: 690 },
  { name: "Pomeriggio", from: 690, to: 1110 },
  { name: "Sera", from: 1110, to: 1440 },
  { name: "Notte", from: 1440, to: 1680 },
];
type El = ReactElement<Record<string, unknown>>;
function all(t: unknown): El[] {
  if (Array.isArray(t)) return t.flatMap(all);
  if (!t || typeof t !== "object" || !("props" in t)) return [];
  return [t as El, ...all((t as El).props["children"])];
}
/** The rail in order: «now», each row's minute, each «+» with the minute it puts at. */
function rail(nowAt: number | null, minutes: number[], gone = false) {
  const at: number[] = [];
  const tree = draw(() =>
    Timeline({
      rows: minutes.map((minute) => ({ minute }) as never),
      now: nowAt === null ? null : { minute: nowAt, label: "" },
      parts,
      gone,
      gap: (m) => (at.push(m), { what: "+ aggiungi", panel: () => "ADD" + m }),
      row: (r: { minute: number }) => String(r.minute),
    }),
  );
  let n = 0;
  return all(tree).flatMap((e) => {
    if (e.type === EmptyTime) return ["+" + at[n++]];
    if (e.type !== OnRail) return [];
    const as = e.props["as"] as string;
    return as === "now" ? ["now"] : as === "entry" ? [e.props["children"]] : [];
  });
}

it("after now, halfway to the part's end", () =>
  expect(rail(840, [780])).toEqual(["780", "now", "+975"]));

it("a thing still to come in the part: between now and it, however near", () => {
  expect(rail(840, [780, 960])).toEqual(["780", "now", "+900", "960"]);
  expect(rail(840, [780, 860])).toEqual(["780", "now", "+850", "860"]);
});

it("a long time passed keeps its own «+», above now", () =>
  expect(rail(1000, [780])).toEqual(["780", "+890", "now", "+1055"]));

it("at every minute of the day there is one, always after now", () => {
  for (let m = 240; m < 1680; m++) {
    const line = rail(m, []);
    expect(line.filter((x) => x === "now")).toHaveLength(1);
    const later = line.slice(line.indexOf("now") + 1);
    expect(later).toHaveLength(1);
    expect(Number(String(later[0]).slice(1))).toBeGreaterThan(m);
  }
});

it("a day gone and a day to come have none", () => {
  expect(rail(null, [780], true)).toEqual(["780"]);
  expect(rail(null, [780]).filter((x) => x === "now")).toEqual([]);
});

it("its tap opens the add under it, at that minute", () => {
  const gap = (m: number) => ({ what: "+ aggiungi", panel: () => "ADD" + m });
  const see = () =>
    draw(() =>
      Timeline({
        ...{ rows: [], parts, gap, row: () => null },
        now: { minute: 840, label: "" },
      }),
    );
  const plus = all(see()).find((e) => e.type === EmptyTime)!;
  (plus.props["onOpen"] as () => void)();
  expect(JSON.stringify(see())).toContain("ADD975");
});
