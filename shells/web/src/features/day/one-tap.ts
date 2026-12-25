/** A tap that writes is heard once by thing: a second one on its way would take the first's «Annulla». */
import { useRef } from "react";

export function useOneTap<T extends { id: string }>(run: (x: T) => Promise<unknown>) {
  const going = useRef(new Set<string>());
  return async (x: T) => {
    if (going.current.has(x.id)) return;
    going.current.add(x.id);
    await run(x).finally(() => going.current.delete(x.id));
  };
}
