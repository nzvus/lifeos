/**
 * features/test-form.ts — a form driven as a browser does, for the tests: drawn, its fields read
 * from what was drawn, some typed over, and posted to the action the screen gave its hook.
 */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

type State = {
  errors: Record<string, string>;
  values: Record<string, string>;
  n: number;
};
type Hook = { action: (prev: State, data: FormData) => Promise<State>; first: State };
/** Where the test's `useActionState` keeps what the screen gave it; `at`: the state it answers. */
export type Seen = { hook?: unknown; at?: unknown };

const text = (s: string) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, "&");
const attr = (tag: string, name: string) => {
  const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag);
  return m ? text(m[1]!) : undefined;
};

/** What a drawn form would post: its inputs, and each drop-down's picked option. */
export function posts(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<input\b[^>]*>/g)) {
    const name = attr(tag, "name");
    if (name) out[name] = attr(tag, "value") ?? "";
  }
  for (const [, open, options] of html.matchAll(/(<select\b[^>]*>)(.*?)<\/select>/gs)) {
    const name = attr(open!, "name");
    const all = [...options!.matchAll(/<option\b[^>]*>/g)].map(([o]) => o);
    const on = all.find((o) => /\sselected=/.test(o)) ?? all[0];
    if (name) out[name] = (on && attr(on, "value")) ?? "";
  }
  return out;
}

/** React's `useActionState` for a test: what the screen gave it goes in `seen`. */
export const actionHook = (seen: Seen) => (action: unknown, first: unknown) => {
  seen.hook = { action, first };
  return [seen.at ?? first, () => {}, false];
};

/** A form opened: what it posts untouched, and its save, from the state it was opened with. */
export function opened(screen: ReactElement, seen: Seen) {
  const fields = posts(renderToStaticMarkup(screen));
  const { action, first } = seen.hook as Hook;
  return {
    fields,
    save: (typed: Record<string, string>, prev: State = first) => {
      const data = new FormData();
      for (const [k, v] of Object.entries({ ...fields, ...typed })) data.set(k, v);
      return action(prev, data);
    },
  };
}
