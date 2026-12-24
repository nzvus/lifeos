"use client";
/**
 * The head of a list whose things are made in place (VIS-110, his §226–§233, K2; kit `ListHead`):
 * the search, then «+», which makes what the search holds — never at the list's end. Made, the
 * list opens its own box, where every value is changed in place (PAT-13). A food: a likely
 * duplicate is said once; digits, or the camera tile, ask the barcode under the row, whose Open
 * Food Facts hit «Crea da qui» makes the food from its label. A meal: its name, then its first
 * food in the search window under the row, made with 100 g — never an empty
 * meal, which no list shows —, or «Stima», a pasto with no ingredienti, its box typed (W-56). An
 * exercise: its name alone; an intake: its name and dose (W-42). Undo: its box's «Elimina».
 */
import { useState } from "react";
import { Glyph, ListHead, Group, Key, Say } from "@lifeos/kit";
import { LineAddRead, type ReadLines } from "@/features/add/LineAdd";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { common } from "@/i18n/common";
import { food } from "@/i18n/food";
import { training } from "@/i18n/training";
import { CodeBand } from "./code-band";

const W = food.make;
const EXERCISE = training.exercise.make;
const DIGITS = /^\d{8,14}$/;

export function MakeInPlace({
  kind,
  make,
  lookup,
  query,
  onQuery,
  search,
  readFoods: readFoods,
  onMade,
}: {
  kind: "cibo" | "pasto" | "esercizio" | "assunzione";
  make: NonNullable<VerbServer["make"]>;
  lookup?: NonNullable<VerbServer["brand"]>["lookup"];
  /** The list's search, held by the list (it filters the rows). */
  query: string;
  onQuery: (q: string) => void;
  /** The search's placeholder. */
  search: string;
  /** What a meal's first food is picked from: the add's foods, read when it opens (PAT-109). */
  readFoods?: ReadLines | undefined;
  /** Made: the list shows its own box, open. */
  onMade: (name: string) => void;
}) {
  // the name a likely duplicate was said for: Enter again on it makes it
  const [twinSaid, setTwinSaid] = useState<string | null>(null);
  // the barcode band under the row: shut, by the camera tile, or by digits typed
  const [scan, setScan] = useState<{ camera: boolean; code?: string } | null>(null);
  const [mealName, setMealName] = useState<string | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);
  // `first` null: a stima
  const makeMeal = (first: string | null) =>
    void make.pasto(mealName!, first).then((r) => {
      if ("made" in r) {
        setMealName(null);
        onMade(r.made);
      } else setPickError(r.refused);
    });
  if (kind === "pasto")
    return (
      <ListHead
        query={query}
        onQuery={onQuery}
        words={{ search, add: W.pasto, name: W.mealName }}
        // its name kept, then its first food in the search's window under the row
        onMake={async (name) => {
          setMealName(name);
          return false;
        }}
        band={
          mealName && (
            <Group flow="window">
              <Key onPress={() => makeMeal(null)}>{common.slots["estimate"]}</Key>
              {readFoods && (
                <LineAddRead
                  read={readFoods}
                  search={W.first}
                  onPick={(c) => makeMeal(c.id)}
                  onClose={() => setMealName(null)}
                />
              )}
              {pickError && (
                <Say as="refused" now="alert">
                  {pickError}
                </Say>
              )}
            </Group>
          )
        }
      />
    );
  if (kind !== "cibo") {
    const [add, name] =
      kind === "esercizio" ? [EXERCISE.add, EXERCISE.add] : [W.assunzione, W.intakeName];
    return (
      <ListHead
        query={query}
        onQuery={onQuery}
        words={{ search, add, name }}
        onMake={async (name) => {
          const r = await make[kind](name);
          if (!("made" in r)) return r.refused;
          onMade(r.made);
          return null;
        }}
      />
    );
  }
  return (
    <ListHead
      query={query}
      onQuery={(q) => {
        // a new search: a code's answer from before goes (the camera stays if open)
        setScan((x) => (x?.camera ? { camera: true } : null));
        onQuery(q);
      }}
      words={{ search, add: W.cibo, name: W.foodName }}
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
              <Key
                rank="scan"
                label={W.scan}
                on={scan !== null}
                onPress={() => setScan((s) => (s ? null : { camera: true }))}
              >
                <Glyph of={{ ui: "scan" }} decorative />
              </Key>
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
                    const r = await make.foodFromCode(code);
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
