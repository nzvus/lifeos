// task 6: the dock's tabs, a move by script; each page's text equal to a fresh load
import { chromium } from "playwright";
const B = "http://localhost:3211", email = process.argv[2];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 705 }, hasTouch: true });
const p = await ctx.newPage();
await ctx.request.post(B + "/api/auth/sign-in/email", { data: { email, password: "probe-local-1234" }, headers: { Origin: B } });
const cdp = await ctx.newCDPSession(p); await cdp.send("Network.enable");
const kinds = new Map(), sizes = [];
cdp.on("Network.requestWillBeSent", (e) => { const h = e.request.headers; const k = (h["RSC"] || h["rsc"]) ? "move" : e.type === "Document" ? "load" : null; if (k) kinds.set(e.requestId, { k, url: new URL(e.request.url).pathname, bytes: 0 }); });
cdp.on("Network.dataReceived", (e) => { const r = kinds.get(e.requestId); if (r) r.bytes += e.dataLength; });
const end = (e) => { const r = kinds.get(e.requestId); if (r) { sizes.push(`${r.k} ${r.url} ${Math.round(r.bytes / 102.4) / 10} KB`); kinds.delete(e.requestId); } };
cdp.on("Network.loadingFinished", end); cdp.on("Network.loadingFailed", end);
p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
let loads = 0; p.on("load", () => loads++);
const text = () => p.evaluate(() => document.querySelector("main")?.innerText ?? "");
await p.goto(B + "/oggi", { waitUntil: "networkidle" });
const tabs = await p.evaluate(() => [...document.querySelectorAll(".k-nav a[href]")].map((a) => [a.textContent.trim(), a.getAttribute("href")]));
console.log("tabs", JSON.stringify(tabs));
const seen = [];
for (const [name, href] of [...tabs.slice(1), tabs[0]]) {
  const n = sizes.length;
  await p.locator(`.k-nav a[href="${href}"]`).first().click();
  await p.waitForLoadState("networkidle"); await p.waitForTimeout(3000);
  seen.push([href, await text(), sizes.slice(n).join(" | "), loads]);
}
for (const [href, t, s, l] of seen) {
  const q = await ctx.newPage(); await q.goto(B + href, { waitUntil: "networkidle" }); await q.waitForTimeout(1500);
  const f = await q.evaluate(() => document.querySelector("main")?.innerText ?? ""); await q.close();
  const a = t.split("\n"), c = f.split("\n");
  console.log(href, "| loads", l, "|", s, "| equal to fresh:", t === f, t === f ? "" : JSON.stringify([a.filter((x) => !c.includes(x)).slice(0, 4), c.filter((x) => !a.includes(x)).slice(0, 4)]));
}
for (const href of ["/oggi/piano", "/oggi", "/oggi/andamento", "/oggi/andamento/obiettivi", "/cibo/elenco"]) {
  const n = sizes.length; await p.goto(B + href, { waitUntil: "networkidle" }); await p.waitForTimeout(1500);
  console.log("page load", href, sizes.slice(n).join(" | "));
}
await b.close();
