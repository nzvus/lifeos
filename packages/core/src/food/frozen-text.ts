/**
 * core/food/frozen-text.ts — the text a food's estimates give, made once for an object that cannot
 * change (W-237 A1): the same food is read for its row, its preps and the meals it is in, on every
 * day drawn, and the text was most of the cost. Only a frozen object is remembered, so what
 * is remembered is what would be made now; any other is read each time. Pure.
 * `frozenPair`: a food's estimates under its marca's, as weighed, by the same rule.
 */
type Texts = Readonly<Record<string, string>>;

export function frozenText(
  make: (of: Texts | undefined) => string,
): (of: Texts | undefined) => string {
  const none = make(undefined);
  const made = new WeakMap<Texts, string>();
  return (of) => {
    if (!of) return none;
    let text = made.get(of);
    if (text === undefined) {
      text = make(of);
      // its values are texts: frozen itself, it is frozen whole
      if (Object.isFrozen(of)) made.set(of, text);
    }
    return text;
  };
}

const NONE: Texts = Object.freeze({});
const pairs = new WeakMap<Texts, WeakMap<Texts, Record<string, string>>>();

/** What `make` gives of these two (one may be missing), made once while both are frozen. */
export function frozenPair(
  a: Texts | undefined,
  b: Texts | undefined,
  make: () => Record<string, string>,
): Record<string, string> {
  const [x, y] = [a ?? NONE, b ?? NONE];
  if (!Object.isFrozen(x) || !Object.isFrozen(y)) return make();
  let of = pairs.get(x);
  if (!of) pairs.set(x, (of = new WeakMap()));
  let had = of.get(y);
  if (!had) of.set(y, (had = Object.freeze(make())));
  return had;
}
