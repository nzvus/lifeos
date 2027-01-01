// A round is held by the open remarks on the screens it touches (RULES_LOG 5 Dec, W-107).
import { expect, it } from "vitest";
import { piecesIn } from "./open-remarks.mjs";

it("the screens' files count, where they are now and where they were", () => {
  const gym = "shells/web/src/features/training/Gym.tsx";
  const old = "src/features/training/Gym.tsx";
  const cube = "packages/kit/src/Cube.tsx";
  expect(piecesIn([gym, old, cube, gym, "docs/x.md", "scripts/a.ts", ""])).toEqual([
    gym,
    old,
    cube,
  ]);
});
