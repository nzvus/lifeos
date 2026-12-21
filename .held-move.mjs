// task 6: what a move between days by the week's strip sends (a page load before, a script's move after)
import { chromium } from "playwright";
const B = "http://localhost:3211", out = process.argv[2], email = process.argv[3];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 705 }, deviceScaleFactor: 2, hasTouch: true });
const p = await ctx.newPage();
await ctx.request.post(B + "/api/auth/sign-in/email", { data: { email, password: "probe-local-1234" }, headers: { Origin: B } });
const net = [];
// the bytes as the browser receives them (decoded), recorded when the request ends or is cut: Next
// aborts a move's fetch once it has read it, so «finished» never comes for most moves
const cdp = await ctx.newCDPSession(p);
await cdp.send("Network.enable");
const kinds = new Map(), sizes = [];
cdp.on("Network.requestWillBeSent", (e) => { const h = e.request.headers; const k = e.request.method === "POST" && (h["Next-Action"] || h["next-action"]) ? "tap" : (h["RSC"] || h["rsc"]) ? "move" : e.type === "Document" ? "load" : null; if (k) kinds.set(e.requestId, { k, url: new URL(e.request.url).pathname, bytes: 0 }); });
cdp.on("Network.dataReceived", (e) => { const r = kinds.get(e.requestId); if (r) r.bytes += e.dataLength; });
const end = (how) => (e) => { const r = kinds.get(e.requestId); if (r) { sizes.push({ kind: r.k, url: r.url, kb: Math.round(r.bytes / 102.4) / 10, how }); kinds.delete(e.requestId); } };
cdp.on("Network.loadingFinished", end("whole"));
cdp.on("Network.loadingFailed", end("cut"));
let loads = 0; p.on("load", () => loads++);
p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
const text = () => p.evaluate(() => document.querySelector("main")?.innerText ?? "");
const step = async (name, f) => { const n = net.length, m = sizes.length; await f(); await p.waitForLoadState("networkidle"); await p.waitForTimeout(4000); console.log(name, JSON.stringify(sizes.slice(m)), "url", new URL(p.url()).pathname, "loads", loads); };
await step("1 load 12", () => p.goto(B + "/oggi/2026-12-12", { waitUntil: "networkidle" }));
const t12 = await text();
await step("2 strip → 11", () => p.locator('.k-dn [aria-label^="venerdì 11"]').first().click());
const t11 = await text();
await step("3 strip → 12", () => p.locator('.k-dn [aria-label^="sabato 12"]').first().click());
const t12b = await text();
await step("4 page load 11 (fresh)", () => p.goto(B + "/oggi/2026-12-11", { waitUntil: "networkidle" }));
const t11fresh = await text();
await step("5 «↩ oggi»", () => p.locator('.k-dn a.back').first().click());
await p.screenshot({ path: out + "/after-back.png" });
const drag = async (x0, x1, y) => { await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y }] }); for (let i = 1; i <= 8; i++) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + ((x1 - x0) * i) / 8, y }] }); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] }); };
await step("5b touch swipe on the page → the day before", async () => { await p.evaluate(() => window.scrollTo(0, 900)); await drag(60, 300, 400); });
await step("6 page load 12 (fresh)", () => p.goto(B + "/oggi/2026-12-12", { waitUntil: "networkidle" }));
const t12fresh = await text();
console.log("12 by move = fresh:", t12b === t12fresh, "| 11 by move = fresh:", t11 === t11fresh, "| 12 first = fresh:", t12 === t12fresh);
if (t11 !== t11fresh) { const a = t11.split("\n"), c = t11fresh.split("\n"); console.log("diff 11:", a.filter((l) => !c.includes(l)).slice(0, 8), "|", c.filter((l) => !a.includes(l)).slice(0, 8)); }
if (t12b !== t12fresh) { const a = t12b.split("\n"), c = t12fresh.split("\n"); console.log("diff 12:", a.filter((l) => !c.includes(l)).slice(0, 8), "|", c.filter((l) => !a.includes(l)).slice(0, 8)); }
await b.close();
