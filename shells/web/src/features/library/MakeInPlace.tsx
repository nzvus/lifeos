"use client";
/**
 * The head of a list whose things are made in place (VIS-110, his §226–§233, K2; kit `ListHead`):
 * the search, then «+», which makes what the search holds — never at the list's end. Made, the
 * list opens its own box, where every value is changed in place (PAT-13). A food: a likely
 * duplicate is said once; digits, or the camera tile, ask the barcode under the row, whose Open
 * Food Facts hit «Crea da qui» makes the food from its label. A meal: its name, then its first
 * food in the search window under the row (as «+ genitore»), made with 100 g — never an empty
 * meal, which no list shows. An exercise: its name alone; an intake: its
 * name and dose (W-42). Undo: its box's «Elimina».
 */
import { useEffect, useRef, useState } from "react";
import { Glyph, ListHead, Group, Key, Say, WORDS } from "@lifeos/kit";
import { typedIntake } from "@lifeos/core/food/intake";
import { makeOnce } from "@/features/add/one-add";
import { keepDraft, draftNow, useDraft } from "@/features/draft";
import { LineAddRead, type ReadLines } from "@/features/add/LineAdd";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { food } from "@/i18n/food";
import { training } from "@/i18n/training";
import { CodeBand } from "./code-band";

const W = food.make;
/** What is made from one typed line: the word of its «+», what to type, and the name in it. */
const BY_NAME = {
  exercise: {
    words: { add: training.exercise.make.add, name: training.exercise.make.add },
    named: (typed: string) => typed,
  },
  intake: {
    words: { add: W.assunzione, name: W.intakeName },
    named: (typed: string) => typedIntake(typed)?.name ?? typed,
  },
};
/** A meal named, its first food not picked yet: kept till it is, or its window is shut (W-279 (7)). */
const MEAL = "pasto";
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
  kind: "cibo" | "pasto" | keyof typeof BY_NAME;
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
  const mealName = useDraft(MEAL);
  // back on the list with a meal named: its name in the search again, above its window
  const came = useRef(false);
  useEffect(() => {
    if (came.current) return;
    came.current = true;
    const name = kind === "pasto" ? draftNow(MEAL) : "";
    if (name && !query) onQuery(name);
  }, [kind, query, onQuery]);
  const [pickError, setPickError] = useState<string | null>(null);
  if (kind === "pasto")
    return (
      <ListHead
        query={query}
        onQuery={(q) => {
          // the name changed by hand: that meal is given up, its window has no other way to shut
          if (mealName && q.trim() !== mealName) keepDraft(MEAL, "");
          onQuery(q);
        }}
        words={{ search, add: W.pasto, name: W.mealName }}
        // its name kept, then its first food in the search's window under the row (as «+ genitore»)
        onMake={async (name) => {
          keepDraft(MEAL, name);
          return false;
        }}
        band={
          // only under its own name: come by a link to another thing, it waits
          mealName &&
          query.trim() === mealName && (
            <Group flow="window">
              {readFoods && (
                <LineAddRead
                  read={readFoods}
                  search={W.first}
                  onPick={(c) =>
                    void makeOnce(["pasto", mealName], (id) =>
                      make.pasto(mealName, c.id, id),
                    )
                      .catch(() => ({ refused: WORDS.form.unanswered }))
                      .then((r) => {
                        if ("made" in r) {
                          keepDraft(MEAL, "");
                          onMade(r.made);
                        } else setPickError(r.refused);
                      })
                  }
                  onClose={() => keepDraft(MEAL, "")}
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
    return (
      <ListHead
        query={query}
        onQuery={onQuery}
        words={{ search, ...BY_NAME[kind].words }}
        onMake={async (name) => {
          const r = await makeOnce(
            [kind, BY_NAME[kind].named(name)],
            (id, retyped) => make[kind](name, id, retyped),
            name,
          );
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
        const r = await makeOnce([kind, name], (id) =>
          make.cibo(name, twinSaid === name, id),
        );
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
                    const r = await makeOnce(["code", code], (id) =>
                      make.foodFromCode(code, id),
                    );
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
