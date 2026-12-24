"use client";
/**
 * «È una ricetta di…» in a saved meal's box (Q-569 (a), MOD-21, W-159): a word key of its actions
 * row (PAT-101) that opens, in place under it (rule 05), the add tile's search over the other saved
 * meals, each its closed box (`AddTile`, PAT-109; as «Unisci», Q-381 (a)). One tapped is the dish:
 * the meal is a ricetta of it at once, and the toast's «Annulla» puts all back (PAT-73: nothing is
 * asked first, as it can be undone).
 */
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AddTile, WORDS, type PlanAction } from "@lifeos/kit";
import { refusal, type VerbServer } from "@/features/objects/use-object-verbs";
import { food } from "@/i18n/food";

const w = food.meal.ways.of;

/** A saved meal the box may be a ricetta of; one in the archive is never offered. */
type Dish = { id: string; name: string; node: ReactNode; archived?: true };

export function useWayOf(
  server: VerbServer,
  say: (text: string, undo?: () => void) => void,
) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const join = server.meal?.wayOf;
  return (meal: { id: string; title: string }, others: readonly Dish[]): PlanAction[] => {
    if (!join || !others.some((d) => !d.archived)) return [];
    const pick = async (dish: Pick<Dish, "id" | "name">) => {
      const r = await join(meal.id, dish.id);
      if (!r.ok) return say(refusal(r.refused));
      const { undo } = r;
      setOpen(null);
      say(
        w.done(meal.title, dish.name),
        undo ? () => void server.revert(undo).then(() => router.refresh()) : undefined,
      );
      router.refresh();
    };
    return [
      {
        key: "wayOf",
        label: w.key,
        onClick: () => setOpen((at) => (at === meal.id ? null : meal.id)),
        ...(open === meal.id
          ? {
              opened: (
                <div className="k-mergein">
                  <AddTile
                    results={others
                      .filter((d) => !d.archived)
                      .map((d) => ({ ...d, type: "recipe" }))}
                    onPick={(d) => void pick(d)}
                    onClose={() => setOpen(null)}
                    words={{
                      add: w.key,
                      search: w.find,
                      name: w.find,
                      close: WORDS.close,
                      none: WORDS.noMatch,
                    }}
                  />
                </div>
              ),
            }
          : {}),
      },
    ];
  };
}
