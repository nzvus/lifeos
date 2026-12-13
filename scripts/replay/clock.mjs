// The replay's frozen clock (change 2026-12-13-names-folders, task 1): loaded with
// `node --import` into the server, every `new Date()` and `Date.now()` is REPLAY_NOW.
// Timers do not read Date, so they still run.
const at = Date.parse(process.env.REPLAY_NOW ?? "");
if (Number.isFinite(at)) {
  const Real = Date;
  class Frozen extends Real {
    constructor(...a) {
      if (a.length === 0) super(at);
      else super(...a);
    }
    static now() {
      return at;
    }
  }
  globalThis.Date = Frozen;
}
