/**
 * core/plans/repeat-lines.ts — a blocco that repeats a food entry (PL-44): its kind and the
 * entry's lines, each a part of the blocco (`catalog_parts`: a food merged with another goes with
 * it, `catalog/merge.ts`), a stima's line, with no food, in the blocco's `defaults`. A line keeps
 * its amount, brand, pack and preps, and what it was named and worth: written again it takes its
 * food's values of that day (ADR-0007), and those it had only when the food has left the lists.
 */
import * as z from "zod";
import type { CheckedLine } from "../entries/check";
import { isOffered, type FoodChoice } from "../food/choices";
import { recipeLines } from "../food/meal";
import { linePreps, PRESET_FIELD, presetPreps } from "../food/states";

/** Where a line with no food is kept in the blocco's `defaults` JSON. */
export const LOOSE = "lines";

/** One line of what a blocco repeats, in the entry's order. */
export type RepeatLine = CheckedLine & {
  /** Its preps (Q-332 (a)), when it carries some. */
  preps?: string[];
  /** Its numbers are its own, not its food's (`food/turn-repeats.ts`): written as they are. */
  own?: true;
};

/** A blocco's part as stored (`catalog_parts`). */
export type RepeatPart = {
  position: number;
  partItemId: string;
  quantity: string | null;
  unit: string | null;
  defaults: Record<string, unknown>;
};

const byField = z.record(z.string(), z.string());
const worth = z.object({
  ...{ name: z.string(), per100: byField, sources: byField.optional() },
});
const loose = z.array(
  worth.extend({ position: z.number(), quantity: z.string(), unit: z.string() }),
);
export type LooseLine = z.infer<typeof loose>[number];
/** The lines with no food a blocco's `defaults` hold. */
export function looseLines(defaults: Readonly<Record<string, unknown>>): LooseLine[] {
  const got = loose.safeParse(defaults[LOOSE]);
  return got.success ? got.data : [];
}

/** An entry's line as a blocco repeats it. */
export function repeatLine(
  l: Omit<CheckedLine, "per100"> & { values: Record<string, string> },
): RepeatLine {
  const { values, ...line } = l;
  const preps = linePreps(values);
  return {
    ...line,
    quantity: String(Number(l.quantity)),
    per100: values,
    ...(preps.length ? { preps } : {}),
  };
}

/** The lines as the blocco stores them: its parts, and those with no food for its `defaults`. */
export function storedLines(lines: readonly RepeatLine[]) {
  const at = lines
    .filter((l) => Number(l.quantity) > 0)
    .map((l, position) => ({ l, position }));
  return {
    parts: at.flatMap(({ l, position }): RepeatPart[] =>
      l.itemId
        ? [
            {
              partItemId: l.itemId,
              defaults: {
                ...(l.productId ? { preferredProduct: l.productId } : {}),
                ...(l.formatId ? { preferredFormat: l.formatId } : {}),
                ...(l.preps ? { [PRESET_FIELD]: l.preps } : {}),
                name: l.name,
                per100: l.per100,
              },
              position,
              quantity: l.quantity,
              unit: l.unit,
            },
          ]
        : [],
    ),
    loose: at.flatMap(({ l, position }) =>
      l.itemId
        ? []
        : [
            {
              position,
              name: l.name,
              quantity: l.quantity,
              unit: l.unit,
              per100: l.per100,
              ...(l.sources ? { sources: l.sources } : {}),
            },
          ],
    ),
  };
}

const text = (v: unknown) => (typeof v === "string" ? v : null);

/** `storedLines` read back; null when the blocco repeats no lines. */
export function keptLines(
  parts: readonly RepeatPart[],
  defaults: Readonly<Record<string, unknown>>,
): RepeatLine[] | null {
  const at = [
    ...parts.map((p) => {
      const was = worth.safeParse(p.defaults);
      const preps = presetPreps(p.defaults);
      return {
        position: p.position,
        line: {
          itemId: p.partItemId,
          productId: text(p.defaults["preferredProduct"]),
          formatId: text(p.defaults["preferredFormat"]),
          name: was.success ? was.data.name : "",
          quantity: String(Number(p.quantity ?? 0)),
          unit: p.unit ?? "g",
          per100: was.success ? was.data.per100 : {},
          ...(preps ? { preps: [...preps] } : {}),
          ...(p.defaults["own"] === true ? { own: true as const } : {}),
          ...(was.data?.sources ? { sources: was.data.sources } : {}),
        },
      };
    }),
    ...looseLines(defaults).map(({ position, ...l }) => ({
      position,
      line: { ...l, itemId: null, productId: null, formatId: null },
    })),
  ];
  return at.length ? at.sort((a, b) => a.position - b.position).map((x) => x.line) : null;
}

/** New lines on their brand · confezione, with that day's values. */
export type OnBrand = (
  lines: readonly CheckedLine[],
  choices: readonly FoodChoice[],
  preps?: readonly (readonly string[] | undefined)[],
) => CheckedLine[] | Promise<CheckedLine[]>;

/**
 * The lines as an entry of `day` holds them: each food on its brand and pack with that day's
 * values, its preps on it, as a tap writes them (`logThing`); a food no longer offered, a line
 * with none, or one whose numbers are its own, as it was. `onBrand`: that day's `onUsualBrand`,
 * however its packs are read.
 */
export async function linesOn(
  lines: readonly RepeatLine[],
  choices: readonly FoodChoice[],
  onBrand: OnBrand,
): Promise<CheckedLine[]> {
  // an archived one some pasto holds is no longer offered either: as it was (ADR-0007)
  const his = choices.filter(isOffered);
  const byKey = new Map(his.map((c) => [c.key, c]));
  const now = lines.map(({ preps, own, ...was }) => {
    if (own) return { line: was, preps: undefined };
    const branded = was.itemId + ":" + was.productId;
    const key = byKey.has(branded) ? branded : was.itemId;
    const format = key === branded ? was.formatId : null;
    const got =
      key &&
      recipeLines(
        {
          parts: [
            {
              key,
              quantity: was.quantity,
              ...(format ? { format } : {}),
              ...(preps ? { stati: preps } : {}),
            },
          ],
        },
        byKey,
      );
    return got
      ? { line: got.lines[0]!, preps: got.stati[0] }
      : { line: was, preps: undefined };
  });
  const on = await onBrand(
    now.map((x) => x.line),
    his,
    now.map((x) => x.preps),
  );
  return on.map((l, i) => (lines[i]!.own ? now[i]!.line : l));
}
