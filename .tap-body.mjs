// task 3: save one +250 ml tap's answer with the held cookie (what is still sent). Throwaway.
import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
const B = "http://localhost:3211", out = process.argv[2];
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 705 } });
await ctx.request.post(B + "/api/auth/sign-in/email", { data: { email: "speed@example.invalid", password: "probe-local-1234" }, headers: { Origin: B } });
const p = await ctx.newPage();
let n = 0;
p.on("response", async (res) => {
  const q = res.request();
  if (q.method() === "POST" && (await q.allHeaders())["next-action"]) {
    const body = await res.body();
    writeFileSync(`${out}/tap${++n}.txt`, body);
    console.log("tap", n, body.length, "B");
  }
});
await p.goto(B + "/oggi/2026-12-12", { waitUntil: "networkidle" });
await p.locator('[aria-label^="Acqua "][aria-label$="aprire"]').first().click();
for (let i = 0; i < 2; i++) { await p.locator('[aria-label="Aggiungi 250 ml"]').first().click(); await p.waitForTimeout(2500); }
await b.close();
