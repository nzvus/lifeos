"use server";
/**
 * The add tile's rows, read when it opens (Q-58 (a), his 27 Nov: «odio il tasto + perché richiede
 * troppi caricamenti e troppe pagine… sempre tutto in place»): Oggi does not read them on load
 * (W-10), the tile asks once it is tapped, as the esercizio's box does (§331).
 */
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import type { AddView } from "@/features/add/view";
import { readAdd } from "./add-data";

export async function addView(asked: {
  giorno?: string;
  stato?: string;
  area?: string;
  ora?: string;
}): Promise<AddView> {
  const owner = await requireOwner();
  const db = await getDb();
  const { back: _back, ...view } = await readAdd(db, owner, asked, true);
  return view;
}
