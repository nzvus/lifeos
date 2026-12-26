/**
 * ⊕ → Training (V-05): pick a routine (most trained first, with its
 * exercises) or none, and the session starts now; gym mode opens. Starting
 * is for today: a past session is edited from its day.
 */
import { startEntry } from "@/features/training/present";
import { Box, Key, PageHeader } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { logicalDay } from "@lifeos/core/engines/time";
import { readExercises, readRoutines } from "@lifeos/core/training";
import { startGym } from "./actions";

export default async function GymStartPage() {
  const owner = await requireOwner();
  const db = await getDb();
  const { clock } = await ownerClock();
  const today = logicalDay(new Date(), clock);
  const routines = await readRoutines(db, owner, today, await readExercises(db, owner));
  return (
    <main className="k-page">
      <PageHeader
        title="Allenamento"
        context="si inizia adesso"
        back={{ label: "Oggi", href: "/oggi" }}
        of={{ fam: "train", kind: "session" }}
      />
      <section className="k-section g2" aria-label="Scegli la scheda">
        <h2>Da una scheda</h2>
        {routines.map((r) => (
          <Key key={r.id} rank="whole" does={startGym.bind(null, r.id)}>
            <Box density="row" rail={false} entry={startEntry(r)} />
          </Key>
        ))}
        {routines.length === 0 && <p className="k-help">Nessuna scheda: inizia senza.</p>}
      </section>
      <section className="k-section g2" aria-label="Senza scheda">
        <Key wide does={startGym.bind(null, "")}>
          Inizia senza scheda
        </Key>
      </section>
    </main>
  );
}
