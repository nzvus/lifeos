// BD-44, W-233: Oggi says why nothing of the band is there, and only then. Made-up hand and owner.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { fileOf, handOf } from "./test-hand";
import { day, none, ROME } from "@lifeos/core/band/test-band";
import type { NoRows } from "@lifeos/app/device/band";
import { band as W } from "@/i18n/band";
import { PickFile, saidInDay } from "./BandAsk";
import { choose, opened, shownNow } from "./here";

const user = { owner: "a", clock: ROME, send: async () => ({ is: "ok" as const }) };
const held = new Map<string, string>();
beforeEach(() => {
  held.clear();
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k: string) => held.get(k) ?? null,
      setItem: (k: string, v: string) => void held.set(k, v),
    },
  });
});
const good = () => fileOf({ ...none, days: [day("2026-06-11T22:00Z", null)] });

it("a file never chosen is said at every opening, to its owner alone; once chosen, nothing is", async () => {
  await opened(handOf(["none"]).hand, user);
  await opened(handOf(["none"]).hand, user); // within the hour
  expect(saidInDay(shownNow(), "a")).toBe("none");
  expect(saidInDay(shownNow(), "b")).toBeNull();
  await choose(handOf([good()]).hand, user);
  expect(saidInDay(shownNow(), "a")).toBeNull();
});

it("a file chosen that is not Gadgetbridge's is said at once", async () => {
  await choose(handOf(["cut"]).hand, user);
  expect(saidInDay(shownNow(), "a")).toBe("cut");
});

it("every reason has its words in the tile, with the one key that chooses the file", () => {
  const reasons: NoRows[] = ["none", "missing", "refused", "cut", "unreadable"];
  for (const trouble of reasons) {
    const { hand } = handOf([trouble]);
    const html = renderToStaticMarkup(
      createElement(PickFile, { hand, user, trouble, title: W.title }),
    );
    expect(html, trouble).toContain(`<b class="nm">Smartband</b>: ${W.trouble[trouble]}`);
    expect(html.match(/<button/g), trouble).toHaveLength(1);
  }
});
