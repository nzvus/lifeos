import { describe, expect, it } from "vitest";
import { GET, HEAD } from "./route";

// DT-60: a missing device file is a 404 in plain text, never the app's HTML
describe("/device/… not built (DT-60)", () => {
  it("answers 404 text, not a page", async () => {
    for (const answer of [GET(), HEAD()]) {
      expect(answer.status).toBe(404);
      expect(answer.headers.get("content-type")).toMatch(/^text\/plain/);
    }
  });
});
