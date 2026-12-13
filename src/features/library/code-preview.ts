"use client";
/**
 * A barcode's preview in a food's box (Q-464 (P1), PAT-13 «a change shown before it is written»;
 * his W-163 (10) «una preview di come apparirebbero tutti i dati cambiati, evidenziandomi quelli
 * che cambierebbero… toccare la tile fa toggle… un tasto conferma»). The server reads the box as
 * the code would leave it and writes nothing (`offer`); the box draws that, its new brand and
 * confezione `planned`, each tile whose value would change yellowed through the kit's `Preview`.
 * A tap on one keeps the food's value (its fields go in `keep`, the box is read again); «Conferma»
 * writes with them kept; the band's × leaves all as it was.
 */
import { useCallback, useRef, useState } from "react";
import type { PreviewMark } from "@lifeos/kit";
import type { CodeOffer } from "./code-band";
import type { FoodView, LibraryRow } from "./library";

type Got = Extract<CodeOffer, { row: unknown }>;

/** Each tile that a label's values drive (its kit key) and the fields it shows. */
const TILES: Record<string, string[]> = {
  kcal: ["kcal"],
  protein: ["protein"],
  carbs: ["carbs", "sugars"],
  fat: ["fat", "saturatedFat"],
  fiber: ["fibre"],
  salt: ["salt"],
  nova: ["nova"],
};

// a tile shows a value rounded: a change under its tenth is no change he could see
const same = (a: number | undefined, b: number | undefined) =>
  a === b ||
  (a !== undefined && b !== undefined && Math.round(a * 10) === Math.round(b * 10));

/** How each tile is marked: what would change, what he keeps, the score that follows them. */
export function previewMarks(
  food: Pick<LibraryRow, "values" | "score">,
  got: Got,
  keep: readonly string[],
): Record<string, PreviewMark> | null {
  // a code on a brand already there adds its confezione only: no value changes
  if (got.taken) return null;
  const p = got.row.products?.find((x) => x.key === got.key);
  if (!p) return null;
  const marks: Record<string, PreviewMark> = {};
  for (const [tile, fields] of Object.entries(TILES)) {
    if (fields.some((f) => keep.includes(f))) marks[tile] = "keep";
    else if (fields.some((f) => !same(p.values[f], food.values[f]))) marks[tile] = "new";
  }
  if (p.voto !== undefined && p.voto !== (food.score?.value ?? undefined))
    marks["voto"] = "drawn";
  return marks;
}

export function useCodePreview(
  r: Pick<LibraryRow, "values" | "score" | "foodId" | "products">,
  offer:
    ((foodId: string, code: string, keep: string[]) => Promise<CodeOffer>) | undefined,
) {
  const [pv, setPv] = useState<{ code: string; keep: string[]; got: Got } | null>(null);
  // each ask a turn: an answer of a turn before (a tap, then another) is dropped
  const turn = useRef(0);
  const ask = (code: string, keep: string[]) => {
    if (!offer || !r.foodId) return;
    const mine = ++turn.current;
    void offer(r.foodId, code, keep).then((o) => {
      if (mine === turn.current && "row" in o) setPv({ code, keep, got: o });
    });
  };
  // stable: the box's open handler holds it
  const leave = useCallback(() => {
    turn.current += 1;
    setPv(null);
  }, []);
  const before = new Set(
    (r.products ?? []).flatMap((p) => (p.packs ?? []).map((k) => k.id)),
  );
  return {
    on: pv !== null,
    /** The band's: a product found starts it, its × leaves it. */
    preview: offer ? { start: (code: string) => ask(code, []), leave } : undefined,
    /** What «Conferma» keeps of the food's. */
    keep: pv?.keep ?? [],
    leave,
    /** The brands as the code would leave them, the new one picked. */
    products: pv ? (pv.got.row.products ?? []) : (r.products ?? []),
    view: (now: FoodView | null) => pv?.got.view ?? now,
    picked: pv?.got.key,
    /** Not written yet: drawn `planned`, with no key that would write. */
    isNew: (key: string) => !!pv && !pv.got.taken && key === pv.got.key,
    isNewPack: (id: string) => !!pv && !before.has(id),
    marks: pv ? previewMarks(r, pv.got, pv.keep) : null,
    /** A tap on a marked tile: its fields kept, or taken new again; the box read again. */
    toggle: (tile: string) => {
      if (!pv) return;
      const fields = TILES[tile] ?? [];
      const kept = fields.some((f) => pv.keep.includes(f));
      ask(
        pv.code,
        kept ? pv.keep.filter((f) => !fields.includes(f)) : [...pv.keep, ...fields],
      );
    },
  };
}
