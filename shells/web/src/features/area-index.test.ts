import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AREA_INDEX } from "./area-index";
import { trackerHref } from "./places";
import { TRACKERS } from "./progress/tracker";

const APP = join(import.meta.dirname, "../app/(app)");
const trackers: string[] = TRACKERS.map((t) => trackerHref(t));
/** A tracker's page is one for all, in its area; any other has its own, the area's or every area's. */
const there = (href: string) => {
  const [, area, ...page] = href.split("/");
  return (
    trackers.includes(href) ||
    [area!, "[area]"].some((a) => existsSync(join(APP, a, ...page, "page.tsx")))
  );
};

describe("each area's tabs (map D, first slice)", () => {
  it("lead only to pages that exist, by an address of the app", () => {
    const rows = Object.values(AREA_INDEX).flatMap((t) => Object.values(t).flat());
    expect(rows.length).toBeGreaterThan(5);
    for (const r of rows) {
      expect(r.href).toMatch(/^\/(oggi|corpo|cibo|mente|soldi|piano)\//);
      expect(there(r.href!), r.href).toBe(true);
    }
  });
});
