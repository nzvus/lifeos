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
