/**
 * ⊕ → «Assunzione» (FOOD-44, ADR-0060): caffè, creatine, integratori — each one
 * tap at its dose, most used first; a mix (a coffee with milk) still goes
 * through the composer; «+ Nuova assunzione» makes a new one.
 */
import { Box, F, List, PageHeader } from "@lifeos/kit";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readFoodChoices, readIntakeUses } from "@lifeos/core/food/catalog";
import { fold } from "@lifeos/core/food/choices";
import { addDays } from "@lifeos/core/engines/time";
import { doseWords } from "@/features/day/intake-words";
import { addContext } from "../kinds";
import { logIntakeAndBack, waterAndBack } from "./actions";

export default async function IntakePage({
  searchParams,
}: {
  searchParams: Promise<{ giorno?: string | string[] }>;
}) {
  const owner = await requireOwner();
  const db = await getDb();
  const { day, today } = await addContext(db, owner, (await searchParams).giorno);
  // Most taken as an «assunzione» first; water is its own kind (his pick 3 Nov, §9.5): its
  // row writes the water, never a food «Acqua».
  const taken = await readIntakeUses(db, owner, addDays(today, -90));
  const items = (await readFoodChoices(db, owner, today))
    .filter((c) => c.intake && c.foodId && fold(c.name).trim() !== "acqua")
    .map((c) => ({ ...c, uses: taken.get(c.foodId!) ?? 0 }))
    .sort((a, b) => b.uses - a.uses || a.name.localeCompare(b.name, "it"));
  return (
    <main className="k-page">
      <PageHeader
        title="Assunzione"
        context={(day === today ? "oggi" : F.Day(day)) + " · adesso, un tocco"}
        back={{ label: "Oggi", href: "/oggi/" + day }}
        of={{ fam: "drink", kind: "supplement" }}
      />
      <section className="k-section g2" aria-label="Le tue assunzioni">
        <form action={waterAndBack.bind(null, day, day === today)}>
          <button type="submit" className="k-pick">
            <Box
              density="row"
              rail={false}
              entry={{
                fam: "drink",
                of: { kind: "water" },
                title: "Acqua",
                meta: "250 ml · conta per l’idratazione",
                value: "+",
              }}
            />
          </button>
        </form>
        {items.length === 0 ? (
          <p className="k-empty k-meta">
            Ancora nessuna: un caffè, la creatina, un integratore. Creane una qui sotto.
          </p>
        ) : (
          <List label="Le tue assunzioni">
            {items.map((c) => (
              <form
                key={c.key}
                action={logIntakeAndBack.bind(null, day, day === today, c.foodId!)}
              >
                <button type="submit" className="k-pick">
                  <Box
                    density="row"
                    rail={false}
                    entry={{
                      fam: "drink",
                      ...(c.drawing ? { of: c.drawing } : { of: { kind: "supplement" } }),
                      title: c.name,
                      meta:
                        doseWords(c.intake!.dose, c.unit, c.intake!.doseName) +
                        (c.uses
                          ? " · " + F.plural(c.uses, "volta", "volte") + " in 90 giorni"
                          : ""),
                      value: "+",
                    }}
                  />
                </button>
              </form>
            ))}
          </List>
        )}
        <a className="k-btn secondary" href={"/aggiungi/assunzione/nuova?giorno=" + day}>
          + Nuova assunzione
        </a>
        <a className="k-link" href={"/aggiungi/pasto?giorno=" + day + "&per=assunzione"}>
          Più cose insieme (un caffè col latte): dal compositore
        </a>
      </section>
    </main>
  );
}
