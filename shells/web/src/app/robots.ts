/**
 * URL /robots.txt: no page is a crawler's. Each visit that starts a server also wakes the
 * database (`instrumentation.ts`), and a signed-out page has nothing to find. A static file:
 * asking for it starts no server.
 */
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
