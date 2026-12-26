// A form with a script of its own (W-237) is still in the page the server answers, never an empty
// place; and an object's page names none of them but by that door.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { prerender } from "react-dom/static";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", async (orig) => ({
  ...(await orig<object>()),
  useRouter: () => ({ refresh: () => {}, push: () => {} }),
}));

import { TrackerForm } from "./own-forms";

it("the server draws the form itself", async () => {
  const { prelude } = await prerender(
    createElement(TrackerForm, { action: async (s: never) => s } as never),
  );
  const html = await new Response(prelude).text();
  expect(html).toContain("<form");
  expect(html).toContain("<input");
});

it("the route's files take a form only from its door", () => {
  const form =
    /import (?!type )[^;]*from "@\/features\/\w+\/(\w+Composer|\w*Form|BarcodeBox)"/;
  const files = execFileSync("git", ["ls-files", "."], { cwd: import.meta.dirname });
  const read = (f: string) => readFileSync(join(import.meta.dirname, f), "utf8");
  const names = files
    .toString()
    .split("\n")
    .filter((f) => /^[\w-]+\.tsx$/.test(f));
  expect(names).toContain("food-forms.tsx");
  expect(names.filter((f) => form.test(read(f)))).toEqual([]);
});
