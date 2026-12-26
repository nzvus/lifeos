/** A movement as its form's starting values (the form's names): the page's and the save's. Pure. */
import { F } from "@lifeos/kit";
import type { DayItem } from "@lifeos/core/day";
import { formOf } from "@/features/day/entry-form";

export function movementForm(
  item: DayItem,
  money: NonNullable<DayItem["money"]>,
  timeZone: string,
): Record<string, string> {
  return {
    direction: money.amountCents > 0 ? "in" : "out",
    amount: F.input(Math.abs(money.amountCents) / 100, 2),
    category: money.categoryId ?? "",
    shop: money.shop,
    note: item.note,
    method: money.method === "cash" ? "cash" : "card",
    start: formOf(item, timeZone)["start"] ?? "",
  };
}
