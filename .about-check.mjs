// task 3: a piece's «cos'è» still shown from the script's words. Throwaway.
import { chromium } from "playwright";
const B = "http://localhost:3211", out = process.argv[2];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 705 } });
await ctx.request.post(B + "/api/auth/sign-in/email", { data: { email: "speed@example.invalid", password: "probe-local-1234" }, headers: { Origin: B } });
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
await p.goto(B + "/oggi/2026-12-12", { waitUntil: "networkidle" });
const html = await p.content();
console.log("words in the page's html:", html.includes("Carni di animali terrestri"));
const card = await p.locator('[aria-label="Il giorno"][role=group]').innerText().catch(() => "");
console.log("card text lines:", card.split("\n").length, JSON.stringify(card.slice(0, 200)));
await b.close();
