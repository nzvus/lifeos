// The replay's frozen clock (change 2026-12-13-names-folders, task 1): loaded with
// `node --import` into the server, every `new Date()`, `Date()` and `Date.now()` is REPLAY_NOW.
import { moveDate } from "./move-date.mjs";

const at = Date.parse(process.env.REPLAY_NOW ?? "");
if (Number.isFinite(at)) moveDate(() => at);

// The replay's frozen weather (handoff 14 Dec: 13 Oggi days differed by the live forecast alone).
// With REPLAY_WEATHER=<file.json>, every Open-Meteo answer is read from that file by its URL; one
// not there is fetched once and written to it. The baseline run records, the branch run reads the
// same answers, so the weather tile is compared too. Without the variable, nothing changes.
const WX = process.env.REPLAY_WEATHER;
if (WX) {
  const fs = await import("node:fs");
  const real = globalThis.fetch;
  const kept = fs.existsSync(WX) ? JSON.parse(fs.readFileSync(WX, "utf8")) : {};
  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : (input?.url ?? String(input));
    if (!/open-meteo\.com/.test(url)) return real(input, init);
    if (!(url in kept)) {
      const r = await real(url);
      kept[url] = { status: r.status, body: await r.text() };
      fs.writeFileSync(WX, JSON.stringify(kept, null, 1));
    }
    const k = kept[url];
    return new Response(k.body, {
      status: k.status,
      headers: { "content-type": "application/json" },
    });
  };
}
