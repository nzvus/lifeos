/**
 * A tap (`looks.ts`), or a write kept (`kept-writes.ts`), was not done: said once, on whatever page is
 * seen (`looks.ts` `takeUndone`). Apart, so a page that only asks the device weighs no tap's work.
 */
export const UNDONE = "lifeos.undone";
const ears = new Set<() => void>();
export function notDone(): void {
  localStorage.setItem(UNDONE, "1");
  ears.forEach((ear) => ear());
}
/** Told when something was not done; answers the way to stop. */
export function onUndone(ear: () => void): () => void {
  ears.add(ear);
  return () => void ears.delete(ear);
}
