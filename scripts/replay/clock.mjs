// The replay's frozen clock (change 2026-12-13-names-folders, task 1): loaded with
// `node --import` into the server, every `new Date()`, `Date()` and `Date.now()` is REPLAY_NOW.
// Timers do not read Date, so they still run. A plain function owning every static method of the
// real Date (UTC, parse…): Next copies only own properties when it wraps Date (13 Dec: a subclass
// lost `Date.UTC`, 726 of 1.013 replayed pages were error pages).
const at = Date.parse(process.env.REPLAY_NOW ?? "");
if (Number.isFinite(at)) {
  const Real = Date;
  const props = Object.getOwnPropertyDescriptors(Real);
  props.now = { ...props.now, value: () => at };
  const Frozen = Object.defineProperties(function Date(...a) {
    if (new.target === undefined) return new Real(at).toString();
    return Reflect.construct(Real, a.length ? a : [at], new.target);
  }, props);
  Object.defineProperty(Real.prototype, "constructor", { value: Frozen });
  globalThis.Date = Frozen;
}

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
