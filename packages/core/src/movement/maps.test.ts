import { describe, expect, it } from "vitest";
import { catalogType, valuesSchema } from "../kinds/catalog";
import { isMapsUrl } from "./maps";

describe("a percorso's map is a Google Maps link only (W-42)", () => {
  it("as «Condividi» gives it", () => {
    for (const u of [
      "https://maps.app.goo.gl/abc",
      "https://goo.gl/maps/abc",
      "https://www.google.com/maps/dir/a/b",
      "https://google.it/maps?q=x",
      "https://www.google.co.uk/maps/@1,2",
    ])
      expect(isMapsUrl(u), u).toBe(true);
  });
  it("nothing else, by any door that edits it", () => {
    const route = valuesSchema(catalogType("route")!);
    for (const u of [
      "javascript:alert(1)",
      "http://google.com/maps",
      "https://google.evil.com/maps",
      "https://maps.app.goo.gl.evil.com/x",
      "https://www.google.com/mapsx",
    ]) {
      expect(isMapsUrl(u), u).toBe(false);
      expect(route.safeParse({ mapsUrl: u }).success, u).toBe(false);
    }
    expect(route.safeParse({ mapsUrl: "https://goo.gl/maps/a" }).success).toBe(true);
    expect(route.safeParse({ mapsUrl: null }).success).toBe(true);
  });
});
