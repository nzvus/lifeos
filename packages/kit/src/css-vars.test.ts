// A CSS variable read with no fallback and defined nowhere drops its whole line in silence: a token
// cut as unused made «Ripeti»'s seven dots 0 px wide, under the photos' 1 % (PL-44, PAT-94).
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";

const read = (dir: string, end: RegExp) =>
  readdirSync(join(__dirname, dir))
    .filter((f) => end.test(f))
    .map((f) => readFileSync(join(__dirname, dir, f), "utf8"))
    .join("\n");

it("every CSS variable read with no fallback is defined", () => {
  const css = read("../styles", /\.css$/).replace(/\/\*[\s\S]*?\*\//g, "");
  // a piece sets some of them itself: `style={{ "--at": … }}`
  const set = new Set<string>(read(".", /\.tsx?$/).match(/--[a-z][\w-]*/g));
  for (const m of css.matchAll(/(--[\w-]+)\s*:/g)) set.add(m[1]!);
  const bare = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]!);
  expect(bare.length).toBeGreaterThan(1000);
  expect([...new Set(bare)].filter((v) => !set.has(v))).toEqual([]);
});

it("a colour of one theme is set in the other too", () => {
  // a stato's line had its colour in the dark alone: in the light it was drawn in none (2 Jan)
  const css = read("../styles", /^tokens\.css$/);
  const names = (theme: string) =>
    new Set(
      css
        .match(new RegExp(`\\[data-theme="${theme}"\\] \\{[^}]*`))![0]
        .match(/--[\w-]+(?=:)/g),
    );
  expect([...names("dark")].filter((v) => !names("light").has(v))).toEqual([]);
});
