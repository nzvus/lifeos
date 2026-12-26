// door-7: the food's form and its box read a micro's «1.000» the same way.
import { expect, it } from "vitest";
import { microTargets } from "@lifeos/core/engines/targets/micros";
import { OFF_EXTRAS } from "@lifeos/core/food/off";
import { groupedNeed } from "@lifeos/kit";
import { foodGrouped } from "./food-grouped";

it("a micro takes the dot of the thousands in the form where it does in the box", () => {
  for (const sex of ["male", "female"] as const)
    for (const t of microTargets({ sex, age: 30 }))
      if (t.micro in OFF_EXTRAS)
        expect(foodGrouped("x." + t.micro), t.micro).toBe(groupedNeed(t.value));
});
