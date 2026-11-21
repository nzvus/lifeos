"use client";
/**
 * A cibo or a pasto added at the end of its list in the Elenco (his §226–§231, K2; kit `AddRow`,
 * PAT-100): the dashed «+» tile; a tap opens the name field in the row with focus, Enter makes it
 * and the list opens its own box, where every value is changed in place (PAT-13). A cibo: a
 * likely duplicate is said once; digits typed, or the camera tile, ask the barcode band under the
 * row, whose Open Food Facts hit «Crea da qui» makes the cibo from its label. A pasto: its name,
 * then its first cibo in the search under the row (as «+ genitore»), made with 100 g — never an
 * empty pasto, which no list shows. Undo: its box's «Elimina».
 */
import { useState } from "react";
import { AddRow, Find, Glyph, type FindItem } from "@lifeos/kit";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { food } from "@/i18n/food";
import { CodeBand } from "./code-band";

const W = food.make;
const DIGITS = /^\d{8,14}$/;

export function MakeInPlace({
  kind,
  make,
  lookup,
  empty,
  cibi,
  onMade,
}: {
  kind: "cibo" | "pasto";
  make: NonNullable<VerbServer["make"]>;
  lookup?: NonNullable<VerbServer["brand"]>["lookup"];
  /** The list is empty: the «+» says its word. */
  empty: boolean;
  /** What a pasto's first cibo is picked from: the cibi, most used first. */
  cibi: readonly FindItem[];
  /** Made: the list shows its own box, open. */
  onMade: (name: string) => void;
}) {
  // the name a likely duplicate was said for: Enter again on it makes it
  const [twinSaid, setTwinSaid] = useState<string | null>(null);
  // the barcode band under the row: shut, by the camera tile, or by digits typed
  const [scan, setScan] = useState<{ camera: boolean; code?: string } | null>(null);
  const [pastoName, setPastoName] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  if (kind === "pasto")
    return (
      <AddRow
        wide={empty}
        words={{ add: W.pasto, name: W.pastoName }}
        // its name kept, then its first cibo in the search's window under the row (as «+ genitore»)
        onMake={async (name) => {
          setPastoName(name);
          return false;
        }}
        band={
          pastoName && (
            <div className="k-findwin">
              <Find
                items={cibi}
                label={W.first}
                hour={new Date().getHours()}
                all
                autoFocus
                onPick={(x) =>
                  void make.pasto(pastoName, x.id).then((r) => {
                    if ("made" in r) {
                      setPastoName(null);
                      onMade(r.made);
                    } else setPickError(r.refused);
                  })
                }
              />
              {pickError && (
                <p className="k-kinerr" role="alert">
                  {pickError}
                </p>
              )}
            </div>
          )
        }
      />
    );
  return (
    <AddRow
      wide={empty}
      words={{ add: W.cibo, name: W.ciboName }}
      onMake={async (name) => {
        if (lookup && DIGITS.test(name)) {
          setScan({ camera: false, code: name });
          return false;
        }
        // a name typed: a code's answer from before goes (the camera stays if open)
        setScan((s) => (s?.camera ? { camera: true } : null));
        const r = await make.cibo(name, twinSaid === name);
        if ("made" in r) {
          setScan(null);
          onMade(r.made);
          return null;
        }
        setTwinSaid(r.twin ? name : null);
        return r.refused;
      }}
      {...(lookup
        ? {
            tiles: (
              <button
                type="button"
                className="k-chip k-hchip k-bartile"
                aria-label={W.scan}
                aria-pressed={scan !== null}
                onClick={() => setScan((s) => (s ? null : { camera: true }))}
              >
                <Glyph of={{ ui: "scan" }} decorative />
              </button>
            ),
            band: scan && (
              <CodeBand
                key={scan.code ?? "camera"}
                lookup={lookup}
                startCamera={scan.camera}
                field={false}
                {...(scan.code ? { code: scan.code } : {})}
                make={{
                  label: W.fromCode,
                  run: async (code) => {
                    const r = await make.ciboFromCode(code);
                    if (!("made" in r)) return { ok: false, say: r.refused };
                    setScan(null);
                    onMade(r.made);
                    return { ok: true, say: "" };
                  },
                }}
              />
            ),
          }
        : {})}
    />
  );
}
