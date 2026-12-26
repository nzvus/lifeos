/**
 * «Back» for a thing grown in place (kinds.md, the law of touch): the phone's own back and Esc run
 * `run` once, in place of leaving the page. The browser's `CloseWatcher` hears both and writes
 * nothing in the page's history; where there is none, Esc alone. An Esc typed in a field is the
 * field's: it drops what was typed (PAT-13) and nothing else.
 */
import { inField } from "./keys";

type Watcher = { onclose: (() => void) | null; destroy: () => void };

export function listenBack(run: () => void): () => void {
  // not in TypeScript's own list of what a browser has yet
  const { CloseWatcher } = globalThis as { CloseWatcher?: new () => Watcher };
  let watcher: Watcher | undefined;
  let typed = false;
  const arm = () => {
    if (!CloseWatcher) return;
    watcher = new CloseWatcher();
    watcher.onclose = () => {
      if (!typed) return run();
      typed = false;
      arm();
    };
  };
  const key = (e: KeyboardEvent) => {
    if (e.key !== "Escape") return;
    typed = inField(e.target) || e.defaultPrevented;
    if (!watcher) return void (typed || run());
    // the watcher hears this same press before anything else runs
    setTimeout(() => (typed = false));
  };
  arm();
  window.addEventListener("keydown", key);
  return () => {
    window.removeEventListener("keydown", key);
    watcher?.destroy();
  };
}
