// task 6b: the body of a strip move to a day the phone has not seen, saved for a split
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const B = "http://localhost:3211", out = process.argv[2], email = process.argv[3];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 705 }, hasTouch: true });
const p = await ctx.newPage();
await ctx.request.post(B + "/api/auth/sign-in/email", { data: { email, password: "probe-local-1234" }, headers: { Origin: B } });
const bodies = [];
// the answer read whole by a route (the browser cuts a move's fetch once Next has read it)
await p.route((u) => u.searchParams.has("_rsc"), async (route) => { const r = await route.fetch({ headers: { ...(await route.request().allHeaders()), "sec-fetch-dest": "empty" } }); const body = await r.body(); bodies.push([new URL(route.request().url()).pathname, body.toString()]); await route.fulfill({ response: r, body }); });
await p.goto(B + "/oggi/2026-12-12", { waitUntil: "networkidle" });
await p.locator('.k-dn [aria-label^="venerdì 11"]').first().click();
await p.waitForLoadState("networkidle"); await p.waitForTimeout(4000);
await p.locator('.k-dn [aria-label^="sabato 12"]').first().click();
await p.waitForLoadState("networkidle"); await p.waitForTimeout(4000);
bodies.forEach(([u, t], i) => { writeFileSync(`${out}/move${i}.txt`, t); console.log(i, u, t.length); });
await b.close();
