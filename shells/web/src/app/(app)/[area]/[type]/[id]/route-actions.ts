"use server";
/**
 * «+ Nuovo percorso» in the Library (W-42, PAT-60, VIS-110): made with only its name, on foot; how,
 * km, minutes, metres on foot and its map are then changed in its box (PAT-13).
 */
import { revalidatePath } from "next/cache";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { checkRoute, createRoute } from "@lifeos/core/movement/routes";
import { thingOnce } from "@lifeos/core/catalog/once";
import { objects } from "@/i18n/objects";
import type { MadeInPlace } from "./food-actions";

const W = objects.route.make;

export async function newRoute(name: string, id?: string): Promise<MadeInPlace> {
  const c = checkRoute({
    name,
    mode: "walk",
    distanceKm: "",
    durationMin: "",
    walkingM: "",
    mapsUrl: "",
  });
  if (!c.ok) return { refused: W.noName };
  const db = await getDb();
  const owner = await requireOwner();
  const made = await thingOnce(
    db,
    owner,
    id,
    (id) => createRoute(db, owner, c.route, id),
    (id) => id,
    (r) => r === "taken",
    c.route.name,
  );
  if (made === "taken") return { refused: W.taken };
  revalidatePath("/", "layout");
  return { made: c.route.name };
}
