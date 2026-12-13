/**
 * «Possibili doppioni» (ADR-0060 slice f, dossiers/objects.md §6; his pick 3
 * Nov: the agent proposes each, he ticks): foods that are a brand of another
 * or the same thing twice (no meal as a variant since R-333). Every
 * answer keeps what was logged (ADR-0007); «Sono diversi» is remembered.
 */
import { notFound } from "next/navigation";
import { PageHeader } from "@lifeos/kit";
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readNotTwins } from "@lifeos/core/account/not-twins";
import { logicalDay } from "@lifeos/core/engines/time";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { exerciseTwins, twinPairs } from "@/features/library/twins";
import { readExercises } from "@lifeos/core/training";
import { asBrand, asOne, notTwins } from "./actions";

export default async function TwinsPage({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const area = (await params).area;
  if (area !== "cibo" && area !== "corpo") notFound();
  const owner = await requireOwner();
  const db = await getDb();
  const today = logicalDay(new Date(), (await ownerClock()).clock);
  const foods = await readFoodChoices(db, owner, today);
  const not = await readNotTwins(db, owner);
  const pairs = twinPairs(foods, not);
  const exercises = exerciseTwins(await readExercises(db, owner), not);
  return (
    <main className="k-page">
      <PageHeader
        title="Possibili doppioni"
        context={
          pairs.length + exercises.length === 0
            ? "nessuno"
            : pairs.length + exercises.length + " da guardare"
        }
        back={
          area === "corpo"
            ? { label: "Corpo · Elenco", href: "/corpo/elenco" }
            : { label: "Cibo · Elenco", href: "/cibo/elenco" }
        }
        of={{ fam: "food" }}
      />
      <section className="k-section g3" aria-label="Doppioni">
        <p className="k-help">
          Per ognuno la proposta è il primo pulsante. I pasti già registrati restano come
          sono: cambia solo da dove li prendi d’ora in poi.
        </p>
        {pairs.length + exercises.length === 0 && (
          <p className="k-empty k-meta">Niente da sistemare.</p>
        )}
        {exercises.map((x) => (
          // The same exercise under an English name (TRAIN-37): its sessions move to the Italian.
          <div key={x.gone.id} className="k-box k-stack g2">
            <span className="k-label">
              «{x.gone.name}» e «{x.keep.name}»: lo stesso esercizio
            </span>
            <div className="k-line g2 wrap">
              <form action={asOne.bind(null, x.keep.id, x.gone.id)}>
                <button type="submit" className="k-btn primary">
                  Uniscili in «{x.keep.name}»
                </button>
              </form>
              <form action={notTwins.bind(null, x.keep.id, x.gone.id)}>
                <button type="submit" className="k-btn link">
                  Sono diversi
                </button>
              </form>
            </div>
          </div>
        ))}
        {pairs.map((t) => (
          <div key={t.a.id + t.b.id} className="k-box k-stack g2">
            <span className="k-label">
              «{t.a.name}» e «{t.b.name}»
            </span>
            <form action={asBrand.bind(null, t.a.id, t.b.id)} className="k-line g2 wrap">
              <input
                className="k-text"
                name="brand"
                defaultValue={t.brand ?? ""}
                placeholder="la marca"
                aria-label={"Marca di «" + t.a.name + "»"}
                style={{ flex: 1, minWidth: "8rem" }}
              />
              <button
                type="submit"
                className={"k-btn " + (t.propose === "brand" ? "primary" : "secondary")}
              >
                È una marca di «{t.b.name}»
              </button>
            </form>
            <div className="k-line g2 wrap">
              <form action={asOne.bind(null, t.b.id, t.a.id)}>
                <button
                  type="submit"
                  className={"k-btn " + (t.propose === "merge" ? "primary" : "secondary")}
                >
                  Sono la stessa cosa: uniscili
                </button>
              </form>
              <form action={notTwins.bind(null, t.a.id, t.b.id)}>
                <button type="submit" className="k-btn link">
                  Sono diversi
                </button>
              </form>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
