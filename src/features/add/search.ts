/**
 * features/add/search.ts — ⊕'s targets (PAT-60): the kinds he can enter, his foods, saved meals
 * and routines, each a door (`href`) or an act in place (a percorso, ACT-18), as rows of the kit's one search (`Find`, PAT-41: one
 * matcher for every search). Pure.
 */
import type { FindItem, GlyphOf } from "@lifeos/kit";
import type { AddAct } from "./rank";

export type AddTarget = {
  key: string;
  title: string;
  /** What it is, in words: «tipo», «cibo», «pasto salvato», «allenamento». */
  sub: string;
  fam: string;
  of?: GlyphOf;
  /** Its door; none when a tap acts in place (`act`). */
  href?: string;
  /** What a tap does in place: a percorso logs its tragitto (ACT-18). */
  act?: AddAct;
};

export type AddRow = FindItem & { href?: string; act?: AddAct };

/** Each target as a `Find` row: its name, what it is beside it (and found by it), its door. */
export const findTargets = (targets: readonly AddTarget[]): AddRow[] =>
  targets.map((t) => ({
    id: t.key,
    name: t.title,
    aliases: [t.sub],
    meta: t.sub,
    ...(t.href !== undefined ? { href: t.href } : {}),
    ...(t.act ? { act: t.act } : {}),
  }));
