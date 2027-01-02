/** The page's side of the hours drawn ahead (`painted.ts`), loaded by Oggi's page alone. */
import type { Looks } from "./looks";
import { tellDevice } from "./start";

/** The keys of the page's storage a drawing rests on. */
const isLook = (key: string) =>
  key.startsWith("lifeos.level.") || key === "lifeos.oggi.filters";

/** The page's levels and filters, told to the worker for the hours it draws ahead. */
export function sayLooks(): void {
  const looks: Looks = {};
  for (let n = 0; n < localStorage.length; n += 1) {
    const key = localStorage.key(n)!;
    if (isLook(key)) looks[key] = localStorage.getItem(key)!;
  }
  tellDevice({ looks });
}
