/** Each cibo's marche, packs and stati on a day's righe, by cibo id (Q-238 (a)): a line's drop-down. */
import type { BoxEntry } from "@lifeos/kit";
import type { StatiOf } from "./stati-row";

type Score = NonNullable<BoxEntry["score"]>;

export type Brands = Readonly<
  Record<
    string,
    {
      /**
       * The cibo has its values cooked (FD-95): each choice offered cooked too, with the cibo's
       * cooked voto and its cooked/raw weight ratio, when known.
       */
      cooked?: { ratio?: number; score?: Score };
      /** Its stati (change 2026-12-04-stato §3b, round). */
      stati?: StatiOf;
      marche: readonly {
        id: string;
        name: string;
        /** Its voto per 100 kcal, as its box in the Elenco (Q-292 (a)). */
        score?: NonNullable<BoxEntry["score"]>;
        /** Each confezione with its price in cents and its size, when known. */
        packs: readonly { id: string; name: string; cents?: number; size?: number }[];
      }[];
    }
  >
>;
