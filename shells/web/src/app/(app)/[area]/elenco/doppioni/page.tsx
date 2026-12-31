/**
 * «Possibili doppioni» (ADR-0060 slice f, dossiers/objects.md §6; his pick 3
 * Nov: the agent proposes each, he ticks): foods that are a brand of another
 * or the same thing twice (no meal as a variant since R-333). Every
 * answer keeps what was logged (ADR-0007) and is told with «Annulla»; «Sono diversi» is remembered.
 */
import { notFound } from "next/navigation";
import { Key, PageHeader } from "@lifeos/kit";
import { ownerToday } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import { readNotTwins } from "@lifeos/core/account/not-twins";
import { readFoodChoices } from "@lifeos/core/food/catalog";
import { exerciseTwins, twinPairs } from "@/features/library/twins";
import { readExercises } from "@lifeos/core/training";
import { asBrand, asOne, notTwins } from "./actions";
import { TwinForm, TwinKey } from "@/features/library/twin-answers";
import { common } from "@/i18n/common";
import { objects } from "@/i18n/objects";
import { objectUndo } from "../../[type]/[id]/actions";

export default async function TwinsPage({
  params,
}: {
  params: Promise<{ area: string }>;
}) {
  const area = (await params).area;
  if (area !== "cibo" && area !== "corpo") notFound();
  const owner = await requireOwner();
  const db = await getDb();
  const today = await ownerToday();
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
              <TwinKey
                rank="main"
                does={asOne.bind(null, x.keep.id, x.gone.id)}
                said={objects.merged}
                revert={objectUndo}
              >
                Uniscili in «{x.keep.name}»
              </TwinKey>
              <TwinKey
                rank="quiet"
                does={notTwins.bind(null, x.keep.id, x.gone.id)}
                said={common.states.saved}
                revert={objectUndo}
              >
                Sono diversi
              </TwinKey>
            </div>
          </div>
        ))}
        {pairs.map((t) => (
          <div key={t.a.id + t.b.id} className="k-box k-stack g2">
            <span className="k-label">
              «{t.a.name}» e «{t.b.name}»
            </span>
            <TwinForm
              send={asBrand.bind(null, t.a.id, t.b.id)}
              said={objects.merged}
              revert={objectUndo}
            >
              <input
                className="k-text"
                name="brand"
                defaultValue={t.brand ?? ""}
                placeholder="la marca"
                aria-label={"Marca di «" + t.a.name + "»"}
                style={{ flex: 1, minWidth: "8rem" }}
              />
              <Key rank={t.propose === "brand" ? "main" : "side"} sends>
                È una marca di «{t.b.name}»
              </Key>
            </TwinForm>
            <div className="k-line g2 wrap">
              <TwinKey
                rank={t.propose === "merge" ? "main" : "side"}
                does={asOne.bind(null, t.b.id, t.a.id)}
                said={objects.merged}
                revert={objectUndo}
              >
                Sono la stessa cosa: uniscili
              </TwinKey>
              <TwinKey
                rank="quiet"
                does={notTwins.bind(null, t.a.id, t.b.id)}
                said={common.states.saved}
                revert={objectUndo}
              >
                Sono diversi
              </TwinKey>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
