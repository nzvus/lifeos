// task 2: the day drawn after taps (held lists) against a fresh load of the same page. Throwaway.
import { chromium } from "playwright";
const B = "http://localhost:3211";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 705 } });
await ctx.request.post(B + "/api/auth/sign-in/email", { data: { email: "speed@example.invalid", password: "probe-local-1234" }, headers: { Origin: B } });
const p = await ctx.newPage();
let loads = 0; p.on("load", () => loads++);
const text = () => p.locator('section[aria-label="La giornata"]').innerText();
await p.goto(B + "/oggi/2026-12-12", { waitUntil: "networkidle" });
const first = await text();
await p.locator('[aria-label^="Acqua "][aria-label$="aprire"]').first().click();
await p.locator('[aria-label="Aggiungi 250 ml"]').first().click();
await p.waitForTimeout(2500);
const tapped = await text();
await p.reload({ waitUntil: "networkidle" });
const fresh = await text();
console.log("loads", loads, "| lines first", first.split("\n").length, "tapped", tapped.split("\n").length, "fresh", fresh.split("\n").length);
console.log("first != fresh (the tap changed the day):", first !== fresh);
console.log("tapped == fresh:", tapped === fresh);
if (tapped !== fresh) { const a = tapped.split("\n"), f = fresh.split("\n"); for (let i = 0; i < Math.max(a.length, f.length); i++) if (a[i] !== f[i]) console.log(i, JSON.stringify(a[i]), "|", JSON.stringify(f[i])); }
// a voce opened after the tap: its box from the held rows
await b.close();
