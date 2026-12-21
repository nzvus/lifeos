// the floor row of route:/api/tempi: a 20-row batch, median of 7, the answer's bytes
const B = "http://localhost:3211";
const r = await fetch(B + "/api/auth/sign-in/email", { method: "POST", headers: { "content-type": "application/json", Origin: B }, body: JSON.stringify({ email: process.argv[2], password: "probe-local-1234" }) });
const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
const row = { at: Date.now(), kind: "tap", path: "/oggi/2026-12-12", ms: 300, bytes: 32000, device: "computer" };
const body = JSON.stringify(Array.from({ length: 20 }, () => row));
const t = [];
let back = 0, status = 0;
for (let i = 0; i < 8; i++) {
  const t0 = performance.now();
  const res = await fetch(B + "/api/tempi", { method: "POST", headers: { cookie, "content-type": "application/json" }, body });
  back = (await res.arrayBuffer()).byteLength; status = res.status;
  if (i) t.push(performance.now() - t0);
}
t.sort((a, b) => a - b);
console.log("status", status, "answer", back, "B; sent", body.length, "B; median", t[3].toFixed(1), "ms of 7:", t.map((x) => x.toFixed(1)).join(" "));
