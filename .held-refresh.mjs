// task 4: a page refreshed by the app's script (held lists) against a fresh load, after one row
// changed in the database; the row put back. Throwaway.
import { chromium } from "playwright";
import { execSync } from "node:child_process";
const B = "http://localhost:3211";
import { readFileSync } from "node:fs";
const M = JSON.parse(readFileSync(".next/server/server-reference-manifest.json")).node;
const idOf = (file, name) => Object.entries(M).find(([, v]) => v.filename.endsWith(file) && v.exportedName === name)[0];
const inp = (r) => ({ reps: String(r), loadKg: "65", rir: "", durationS: "", warmup: false });
const gymSet = (r) => ctx.request.post(B + "/corpo/sessione/f0012978-0ca1-47c5-ad12-16420849e6c1", { headers: { "Next-Action": idOf("palestra/actions.ts", "changeGymSet"), "Content-Type": "text/plain;charset=UTF-8", Accept: "text/x-component", Origin: B }, data: JSON.stringify(["6f933fc1-279d-47ba-b0be-edd48f846c88", 2, inp(r)]) });
const sql = (q) => execSync(`psql -h 127.0.0.1 -p 54329 -U lifeos lifeos -Atc "${q}"`).toString().trim();
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 360, height: 705 } });
await ctx.request.post(B + "/api/auth/sign-in/email", { data: { email: "speed@example.invalid", password: "probe-local-1234" }, headers: { Origin: B } });
const p = await ctx.newPage();
p.on("pageerror", (e) => console.log("PAGEERROR", e.message));
let loads = 0; p.on("load", () => loads++);
const cases = [
  ["gym", "/corpo/sessione/f0012978-0ca1-47c5-ad12-16420849e6c1", "main",
   13, 11],
  ["cibi", "/cibo/elenco", "main",
   "update catalog_items set name='Fiocchi d''avena z' where id='2133834d-f997-514c-a6d3-24c09128f200'",
   "update catalog_items set name='Fiocchi d''avena' where id='2133834d-f997-514c-a6d3-24c09128f200'"],
];
for (const [name, url, sel, change, back] of cases) {
  loads = 0;
  await p.goto(B + url, { waitUntil: "networkidle" });
  const t0 = await p.locator(sel).innerHTML();
  if (typeof change === "number") await gymSet(change); else sql(change);
  let sizes = [];
  const on = async (r) => { if (r.request().headers()["rsc"]) sizes.push((await r.body().catch(() => Buffer.alloc(0))).length); };
  p.on("response", on);
  await p.evaluate(() => window.next.router.refresh());
  await p.waitForTimeout(3000);
  p.off("response", on);
  const t1 = await p.locator(sel).innerHTML();
  await p.reload({ waitUntil: "networkidle" });
  const t2 = await p.locator(sel).innerHTML();
  if (typeof back === "number") await gymSet(back); else sql(back);
  console.log(name, "| refresh answers B", sizes, "| changed by the row:", t0 !== t2, "| refreshed == fresh load:", t1 === t2, "| loads", loads);
  if (t1 !== t2) { const a = t1.split(">"), f = t2.split(">"); let n = 0; for (let i = 0; i < Math.max(a.length, f.length) && n < 6; i++) if (a[i] !== f[i]) { n++; console.log("  ", i, JSON.stringify(a[i]), "|", JSON.stringify(f[i])); } }
}
await b.close();
