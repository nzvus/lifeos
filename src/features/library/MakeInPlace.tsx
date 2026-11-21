"use client";
/**
 * A cibo or a pasto made in place in the Elenco (his §226–§228, K2; kit `NewBox`): «+» puts an
 * open box at the top of the list, its name a field with focus. A cibo: Enter makes it with its
 * name only (a likely duplicate said once), or its barcode band makes it from Open Food Facts. A
 * pasto: Enter keeps its name and opens the cibi search; the first pick makes it with 100 g.
 * Every value is then changed in its own box, as for any other (PAT-13). Undo: its box's «Elimina».
 */
import { useState } from "react";
import { Find, NewBox, type FindItem } from "@lifeos/kit";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { food } from "@/i18n/food";
import { CodeBand } from "./code-band";

const W = food.make;

export function MakeInPlace({
  kind,
  make,
  lookup,
  cibi,
  onMade,
  onClose,
}: {
  kind: "cibo" | "pasto";
  make: NonNullable<VerbServer["make"]>;
  lookup?: NonNullable<VerbServer["brand"]>["lookup"];
  /** What the pasto's first cibo is picked from: the cibi, most used first. */
  cibi: readonly FindItem[];
  /** Made: the list shows its real box, open. */
  onMade: (name: string) => void;
  onClose: () => void;
}) {
  // the name a likely duplicate was said for: Enter again on it makes it
  const [twinSaid, setTwinSaid] = useState<string | null>(null);
  const [pastoName, setPastoName] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  const words = {
    name: kind === "cibo" ? W.ciboName : W.pastoName,
    close: W.close,
    busy: W.busy,
  };
  if (kind === "cibo")
    return (
      <NewBox
        fam="food"
        of={{ fam: "food", kind: "ingredient" }}
        words={words}
        onClose={onClose}
        onMake={async (name) => {
          const r = await make.cibo(name, twinSaid === name);
          if ("made" in r) {
            onMade(r.made);
            return null;
          }
          setTwinSaid(r.twin ? name : null);
          return r.refused;
        }}
      >
        {lookup && (
          <CodeBand
            lookup={lookup}
            make={{
              label: W.fromCode,
              run: async (code) => {
                const r = await make.ciboFromCode(code);
                if ("made" in r) onMade(r.made);
                return "made" in r
                  ? { ok: true, say: "" }
                  : { ok: false, say: r.refused };
              },
            }}
          />
        )}
      </NewBox>
    );
  return (
    <NewBox
      fam="food"
      of={{ fam: "food", kind: "recipe" }}
      words={words}
      onClose={onClose}
      onMake={async (name) => {
        setPastoName(name);
        setPickError(null);
        return null;
      }}
    >
      {pastoName === null ? (
        <p className="k-help">{W.nameFirst}</p>
      ) : (
        <>
          <Find
            items={cibi}
            label={W.first}
            hour={new Date().getHours()}
            all
            autoFocus
            onPick={(x) =>
              void make.pasto(pastoName, x.id).then((r) => {
                if ("made" in r) onMade(r.made);
                else setPickError(r.refused);
              })
            }
          />
          {pickError && (
            <p className="k-kinerr" role="alert">
              {pickError}
            </p>
          )}
        </>
      )}
    </NewBox>
  );
}
