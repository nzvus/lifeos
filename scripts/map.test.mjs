// The map's reach (W-282): a piece loaded later by `import()` is reached, one nobody loads is not.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";

const FILES = {
  "docs/spec/page-states.json": "{}",
  "packages/kit/src/index.ts": "",
  "shells/web/src/app/page.tsx": `
    import dynamic from "next/dynamic";
    import { lazy } from "react";
    import { Still } from "@/features/a/Still";
    const One = dynamic(() => import("@/features/a/One").then((m) => m.One));
    const Two = lazy(() => import("../features/a/Two"));
    const three = () => import(\`@/features/a/Three\`);
    type T = import("@/features/a/TypeOnly").T;
    const name = "@/features/a/Named";
    const named = () => import(name);`,
  "shells/web/src/features/a/One.tsx": `const f = () => import("./Under");`,
  ...Object.fromEntries(
    ["Still", "Two", "Three", "Under", "TypeOnly", "Named", "Nobody"].map((n) => [
      `shells/web/src/features/a/${n}.tsx`,
      `export const ${n} = 1;`,
    ]),
  ),
};
let root;
beforeAll(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "map-"));
  for (const [f, text] of Object.entries(FILES)) {
    fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true });
    fs.writeFileSync(path.join(root, f), text);
  }
});
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

it("follows import() of a written path, through what it loads; never a type or a name", () => {
  execFileSync(process.execPath, ["scripts/map.mjs", root]);
  const map = fs.readFileSync(path.join(root, "docs/spec/map.md"), "utf8");
  const lost = map.split("## 6.")[1].match(/a\/\w+(?=\.tsx)/g);
  expect(lost).toEqual(["a/Named", "a/Nobody", "a/TypeOnly"]);
});
