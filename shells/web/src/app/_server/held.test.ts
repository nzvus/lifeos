/** Who gets less than the whole list (DT-62, W-237 (8)): the app's own script alone, never a page load. */
import { beforeEach, expect, it, vi } from "vitest";
import { heldMarks } from "@lifeos/core/held";

vi.mock("server-only", () => ({}));
const from = { dest: "", mode: "", held: "" };
vi.mock("next/headers", () => ({
  headers: async () =>
    new Headers({ "sec-fetch-dest": from.dest, "sec-fetch-mode": from.mode }),
  cookies: async () => ({ get: () => ({ value: from.held }) }),
}));
import { held } from "./held";

beforeEach(() => Object.assign(from, { dest: "document", mode: "navigate", held: "" }));

it("a page load is whole whatever its cookie says, by the service worker too", async () => {
  const list = [{ a: 1 }, { a: 2 }];
  const { m } = await held(list);
  from.held = m;
  expect(heldMarks(m).has(m)).toBe(true);
  from.dest = "empty";
  expect((await held(list)).add).toBeDefined();
  from.mode = "cors";
  expect(await held(list)).toEqual({ m });
});
