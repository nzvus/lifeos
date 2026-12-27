"use client";
/**
 * `Nutrients` of a thing whose numbers can say another source (MOD-12, PAT-13): the pick shows at
 * once. Apart, so a page of sums (Andamento) does not load it (W-237).
 */
import type { ComponentProps } from "react";
import { useChosen } from "./chosen";
import { Nutrients } from "./Nutrients";
import type { SourceFor } from "./number-source";

/** The sources with the last pick drawn at once, before the server has answered (W-251). */
function useSources(source: SourceFor | undefined): {
  of: SourceFor;
  toast: ReturnType<typeof useChosen>["toast"];
} {
  const chosen = useChosen();
  return {
    toast: chosen.toast,
    of: (key) => {
      const from = source?.(key);
      const c = from?.choose;
      if (!c) return from;
      const value = chosen.now(key, c.value);
      return {
        word:
          value === c.value ? from.word : c.options.find((o) => o.value === value)?.label,
        choose: {
          ...c,
          value,
          save: (to) => {
            chosen.pick(key, c.value, to, c.save);
            return Promise.resolve(null);
          },
        },
      };
    },
  };
}

export function OwnNutrients(props: ComponentProps<typeof Nutrients>) {
  const sources = useSources(props.source ?? props.data.from);
  return (
    <>
      <Nutrients {...props} source={sources.of} />
      {sources.toast}
    </>
  );
}
