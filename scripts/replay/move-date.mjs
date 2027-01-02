/**
 * From here on `new Date()`, `Date()` and `Date.now()` say `now()`; timers do not read Date, so they
 * still run. A plain function owning every static method of the real Date (UTC, parse…): Next copies
 * only own properties when it wraps Date (13 Dec: a subclass lost `Date.UTC`, 726 of 1.013 replayed
 * pages were error pages).
 */
export function moveDate(now) {
  const Real = Date;
  const props = Object.getOwnPropertyDescriptors(Real);
  props.now = { ...props.now, value: now };
  const Moved = Object.defineProperties(function Date(...a) {
    if (new.target === undefined) return new Real(now()).toString();
    return Reflect.construct(Real, a.length ? a : [now()], new.target);
  }, props);
  Object.defineProperty(Real.prototype, "constructor", { value: Moved });
  globalThis.Date = Moved;
}
