"use client";
import type { LineFood } from "@/features/add/LineAdd";
import type { Picked, Tap } from "@/features/add/things-view";
import type { PrepsOf } from "@/features/box/preps-row";
import type { BarcodeAnswer, CodeOffer } from "@/features/library/code-band";
import type { FoodView } from "@/features/library/library";
import type { RoutineOffer } from "@/features/library/RoutineExercises";
import type { DaysServer } from "@/features/library/thing-day";
/**
 * A catalog object's verbs (PAT-16…24, MOD-20), shared by its page and by its box in the Library
 * (PAT-101): «Parti da» opens the type's form from it, «Unisci» its sheet, the rest
 * run through `core/verbs` and answer with a toast and «Annulla» (PAT-21, PAT-74).
 */
import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  MergeInPlace,
  type MergeSheet,
  useToast,
  WORDS,
  type BoxEntry,
  type ObjectVerb,
  type PlanAction,
} from "@lifeos/kit";
import type { GroundView } from "@/features/training/ground";
import type { Removed } from "@lifeos/core/food/remove";
import type { TurnTo } from "@lifeos/core/food/turn";
import type { Pot } from "@lifeos/core/food/cooked";
import type { Asked } from "@lifeos/core/sync/asked";

/** What a bin did, and its «Annulla» token; or why not. */
type Binned = (Removed & { undo: string | null }) | { refused: string };
import { common } from "@/i18n/common";
import { objects } from "@/i18n/objects";
import { repeat } from "@/i18n/repeat";
import type { SourceKind } from "@lifeos/core/food/source";

/** An exercise's picked session as its box draws it (W-129 (24)): the server's answer. */
export type ExerciseView = {
  /** The day of the session it shows. */
  day: string;
  /** That session's score, as the gym judges it (`readExerciseVoti`, one truth with the row's). */
  voto: BoxEntry["score"] | null;
  /** That session as the gym draws it, cut to the exercise (W-129 (24)); null with no cube. */
  ground: GroundView | null;
};

/** A routine's box read on open (W-129 (24)): one of its sessions as the gym draws it. */
export type RoutineView = {
  /** The session shown: the opened day's, else its last, else «la prossima». */
  on: string;
  ground: GroundView | null;
  voto: BoxEntry["score"] | null;
};

export type Answer =
  /** `doubt`: what «Salvato» adds, numbers typed that cannot be (FD-08); `stops`: its repeat too. */
  | { ok: true; undo: string | null; doubt?: string; stops?: true }
  /** `offer`: the verb that would do instead («archive» for a thing in use). */
  | { ok: false; refused: string; offer?: string; detail?: string };

/** The server's side of the verbs, passed down from the page (server actions). */
export type VerbServer = {
  run: (type: string, id: string, verb: string) => Promise<Answer>;
  /** «Annulla»: the token a write answered (PAT-21, Q-544 (a)). */
  revert: (token: string) => Promise<Answer>;
  mergePreview: (type: string, keep: string, gone: string) => Promise<string[]>;
  merge: (type: string, keep: string, gone: string) => Promise<Answer>;
  /** One value saved in place (PAT-13), with its undo. */
  edit?: (
    type: string,
    id: string,
    key: string,
    value: string | number | boolean | null,
  ) => Promise<Answer>;
  /** An exercise's box read on open: its last session's cube cut to it and its score (§331). */
  exercise?: {
    view: (exerciseId: string, sessionId?: string) => Promise<ExerciseView | null>;
  };
  /** The days of a thing, read as its box opens, and their keys (W-219). */
  days?: DaysServer;
  /** A routine's box read on open: a session's ground (W-129 (24)). */
  routine?: {
    view: (routineId: string, sessionId?: string) => Promise<RoutineView | null>;
    /** The exercises its add offers, read when it opens (W-10). */
    offers: () => Promise<RoutineOffer[]>;
    /** One exercise added at the end, moved to a place from 1, or taken off (null) (W-42). */
    exercise: (
      routineId: string,
      exerciseId: string,
      to: number | "end" | null,
    ) => Promise<Answer>;
  };
  /** A food's box read on open: its nutrients, «Usato in», doubts, its brands's (W-10). */
  food?: {
    view: (foodId: string) => Promise<FoodView | null>;
    /** The foods a meal's «+ ingrediente» offers, read when it opens (PAT-109, `LineAdd`); in a
     *  saved meal's own box the saved meals too (`meals`). */
    lines?: (meals?: boolean) => Promise<{ cibi: LineFood[]; rankAt: number }>;
  };
  /** Its name changed in place: a box's title held (his §241 (e)), with its undo. */
  rename?: (type: string, id: string, name: string) => Promise<Answer>;
  /** A saved meal's lines, where the Library draws them (MOD-23, §169). */
  meal?: {
    /** A meal put inside another, a line × 1 (Q-630 (a)); refused when it would loop. */
    hold: (mealId: string, heldId: string, by?: Asked) => Promise<Answer>;
    /** A held meal's × k typed; null takes its line out, its foods with it. */
    held: (mealId: string, heldId: string, k: number | null) => Promise<Answer>;
    /** A held meal on another ricetta of its dish, its place and × k kept (Q-695 (a)). */
    swap?: (mealId: string, heldId: string, toId: string, by?: Asked) => Promise<Answer>;
    /** «+» on a dish's ricette (MOD-21): one named, copied from another; `made` its id. */
    way?: (
      dishId: string,
      name: string,
      fromId: string,
      id: string,
    ) => Promise<Answer & { made?: string }>;
    /** «Tipo»: a typed pasto made an ingrediente, or back (W-56); `refused` in his words. */
    turn?: (id: string, to: TurnTo) => Promise<Answer>;
    /** A cooked dish as an ingrediente (Q-693 (a)): what a ricetta holds; made, or weighed again. */
    cook?: {
      pot: (recipeId: string) => Promise<Pot | null>;
      /** `refused` in his words. */
      make: (id: string, grams: number, again: boolean, by: Asked) => Promise<Answer>;
      /** What the whole ricetta weighs cooked (W-159); `refused` as above. */
      weigh: (id: string, grams: number) => Promise<Answer>;
    };
    /** Two saved meals as one dish: one ricetta when made alike, else two. */
    join?: (mealId: string, dishId: string) => Promise<Answer & { did?: "same" | "way" }>;
    /** A food's grams set, added, or taken out (null) in the meal's box (§169). */
    food: (
      mealId: string,
      key: string,
      quantity: number | null | "usual",
    ) => Promise<Answer>;
    /** A food's brand changed in the meal's box, null = none (his §311, Q-51 (a)). */
    brand?: (
      mealId: string,
      key: string,
      product: string | null,
      format?: string | null,
    ) => Promise<Answer>;
    /** A line's preset preps set in the meal's box, the pick's keys (Q-410 (a)); false: refused. */
    stati?: (mealId: string, key: string, preps: readonly string[]) => Promise<boolean>;
    /** Each of the meal's foods with its preps, by food, read when its lines open (W-10). */
    prepsOf?: (mealId: string) => Promise<Record<string, PrepsOf>>;
  };
  /** A food's brands from its box (his §197): «+» makes one from the most used (`fromId`). */
  /** A thing logged now from its box (a meal saved's «Registra», PAT-60); «Annulla» reverts
   *  its token (Q-544 (a)). */
  log?: {
    /** `tap`: the id its entry takes, made at the tap (ADR-0070). */
    now: (key: string, tap: Tap) => Promise<Picked>;
    revert: (token: string) => Promise<boolean>;
  };
  /** A food, a meal or an exercise made in place in the Library (his §226–§228, K2; W-42): its
   *  name, or why not. `id`, here and in `brand`: its own, made at the tap (ADR-0070, `makeOnce`). */
  make?: {
    cibo: (
      name: string,
      twinOk: boolean,
      id: string,
    ) => Promise<{ made: string } | { refused: string; twin?: true }>;
    foodFromCode: (
      code: string,
      id: string,
    ) => Promise<{ made: string } | { refused: string; twin?: true }>;
    pasto: (
      name: string,
      firstKey: string,
      id: string,
    ) => Promise<{ made: string } | { refused: string }>;
    exercise: (
      name: string,
      id: string,
    ) => Promise<{ made: string } | { refused: string }>;
    /** Its name and its dose, as typed («Magnesio 3 g»); `retyped`: not as the first time. */
    intake: (
      typed: string,
      id: string,
      retyped: boolean,
    ) => Promise<{ made: string } | { refused: string }>;
    route: (name: string, id: string) => Promise<{ made: string } | { refused: string }>;
    /** Empty: its exercises are added in its box (W-42). */
    routine: (
      name: string,
      id: string,
    ) => Promise<{ made: string } | { refused: string }>;
  };
  brand?: {
    add: (
      foodId: string,
      name: string,
      fromId: string | null,
      id: string,
    ) => Promise<string | null>;
    /** A brand's packs in its box (his §221): one added, or one's size changed. */
    addPack: (
      productId: string,
      size: number,
      unit: "g" | "ml",
      id: string,
    ) => Promise<string | null>;
    setPack: (formatId: string, size: number, unit: "g" | "ml") => Promise<Answer>;
    /** A pack's price in € typed in its box (his Q-52 (a)): a purchase today. */
    packPrice?: (formatId: string, euros: number) => Promise<Answer>;
    /** A barcode asked in the band, and the brand Open Food Facts gives for it (his §226). */
    lookup: (code: string) => Promise<BarcodeAnswer>;
    /** «Conferma» on the preview: written, the fields in `keep` left the food's (Q-464 (P1)). */
    fromCode: (
      foodId: string,
      code: string,
      keep: string[],
      id: string,
    ) => Promise<{ ok: boolean; say: string }>;
    /** The box as the code would leave it, nothing written (Q-464 (P1)). */
    offer?: (foodId: string, code: string, keep: string[]) => Promise<CodeOffer>;
    /** The bin of a held brand or confezione (Q-463 (M1), MOD-20); `back` is its «Annulla». */
    bin?: {
      brand: (productId: string) => Promise<Binned>;
      pack: (formatId: string) => Promise<Binned>;
      /** «Annulla»: the token the bin answered (PAT-21, Q-544 (a)). */
      back: (token: string) => Promise<boolean>;
    };
    /** A kind or micro per 100 typed in place (his §224). */
    estimate: (itemId: string, field: string, value: number | null) => Promise<Answer>;
    /** Where one of its numbers comes from (MOD-12). */
    source?: (itemId: string, field: string, to: SourceKind) => Promise<Answer>;
  };
};

/** The object a verb is done on. */
type VerbTarget = {
  type: string;
  id: string;
  title: string;
  /** Archived (Q-465 (D1)): «Elimina» then deletes or is refused — never archives again. */
  archived?: boolean;
  /** The type's create form: «Parti da…» opens it from this object. */
  newHref: string;
  /** The other objects of its type, for «Unisci» (PAT-18): each its closed box (`node`, Q-381 (a)). */
  others: readonly { id: string; name: string; node?: ReactNode }[];
  typeName: string;
};

const DONE: Partial<Record<ObjectVerb, string>> = {
  archive: common.states.archived,
  restore: common.states.restored,
  trash: common.states.deleted,
  delete: common.states.deleted,
};
/** What a verb did, for its toast; an archived thing's repeat stops with it, said (PA-15). */
export const saidOf = (v: ObjectVerb, title: string, stops?: true) =>
  (DONE[v] ?? common.states.saved) + (stops ? " · " + repeat.stopped(title) : "");
const DANGER = new Set<string>(["delete", "trash"]);

/**
 * The verbs of a box's actions row (PAT-101), in the type's order: «Ripristina» only on an
 * archived object (its verbs have no «Archivia», Q-465 (D1)), «Unisci» only with another of its
 * type, one «Elimina».
 */
export function rowVerbs(
  verbs: readonly string[],
  hasOthers: boolean,
): { verb: ObjectVerb; danger: boolean }[] {
  return (
    verbs
      .filter(
        (v) =>
          (v !== "restore" || !verbs.includes("archive")) && (v !== "merge" || hasOthers),
      )
      .filter((v) => !(v === "trash" && verbs.includes("delete")))
      // the trash absorbs «Archivia» (his §169): a thing in use is archived by it
      .filter((v) => !(v === "archive" && verbs.includes("delete")))
      .map((v) => ({ verb: v as ObjectVerb, danger: DANGER.has(v) }))
  );
}

export const refusal = (r: string) =>
  objects.refused[r as keyof typeof objects.refused] ?? objects.refused.other;

/** With the name it is for: what holds the thing, or the one that is there already (PA-07). */
export const refusedOf = ({ refused, detail }: { refused: string; detail?: string }) =>
  detail && refused === "held"
    ? objects.heldIn(detail)
    : (detail ? detail + " · " : "") + refusal(refused);

/** An answer that never came (no network): a refusal as any other, said by who asked. */
export const heard = <A extends Answer>(answer: Promise<A>) =>
  answer.catch((): Extract<Answer, { ok: false }> => ({ ok: false, refused: "lost" }));

/**
 * `page`: what an object's own page brings. `say`: who says what was done, since a verb may leave that
 * page; else the hook's own toast. `Merge`: the sheet of its «Unisci»; a box joins in place, and its
 * page does not load the sheet.
 */
export function useObjectVerbs(
  server: VerbServer,
  page?: { say: ReturnType<typeof useToast>["say"]; Merge: typeof MergeSheet },
) {
  const router = useRouter();
  /** A toast's «Annulla»: run, then the page read again; its answer goes to the toast. */
  const undoing = (run: () => Promise<Answer | boolean | object>) => async () => {
    const r = await run();
    router.refresh();
    return typeof r === "object" && "ok" in r ? r.ok : r;
  };
  const undoOf = (token: string | null) =>
    token ? undoing(() => server.revert(token)) : undefined;
  const { say: here, toast } = useToast();
  const say = page?.say ?? here;
  const [merging, setMerging] = useState<VerbTarget | null>(null);
  // «Unisci» on a box: open in place under its actions row, never a sheet (Q-381 (a), rule 05)
  const [joining, setJoining] = useState<string | null>(null);
  const [hour] = useState(() => new Date().getHours());

  const act = async (t: VerbTarget, verb: ObjectVerb) => {
    let v = verb;
    if (v === "merge") return setMerging(t);
    if (v === "startFrom") return router.push(`${t.newHref}?da=${t.id}`);
    let r = await heard(server.run(t.type, t.id, v));
    // The trash absorbs «Archivia» (his §169): a thing already used is archived, not refused
    // (MOD-20: delete only if unused, else archive); the toast says which, with «Annulla».
    if (
      !r.ok &&
      !t.archived &&
      v === "delete" &&
      r.refused === "in_use" &&
      r.offer === "archive"
    ) {
      v = "archive";
      r = await heard(server.run(t.type, t.id, v));
    }
    if (!r.ok) return say(refusedOf(r));
    say(saidOf(v, t.title, r.stops), undoOf(r.undo));
    return v;
  };

  /** The other joined into this one, told with «Annulla» (PAT-21); a refusal in his words. */
  const join = async (t: VerbTarget, other: string): Promise<string | null> => {
    const r = await server.merge(t.type, t.id, other);
    if (!r.ok) return refusedOf(r);
    say(objects.merged, undoOf(r.undo));
    router.refresh();
    return null;
  };

  /** «Unisci» open under a box's actions row (Q-381 (a)): the others as their closed boxes. */
  const joinIn = (t: VerbTarget) => (
    <MergeInPlace
      candidates={t.others.map((o) => ({ ...o, type: t.type, node: o.node ?? o.name }))}
      search={objects.find(t.typeName)}
      preview={(o) => server.mergePreview(t.type, t.id, o.id)}
      onConfirm={(o) => join(t, o.id)}
      onClose={() => setJoining(null)}
    />
  );

  /** A box's actions row from its verbs (PAT-101): every verb in one row, «Altro» gone. */
  const actions = (t: VerbTarget, verbs: readonly string[]): PlanAction[] =>
    rowVerbs(verbs, t.others.length > 0).map(({ verb, danger }) => {
      const label = WORDS.verbs[verb] ?? verb;
      return {
        key: verb,
        label,
        aria: label + " " + t.title,
        ...(danger ? { danger: "delete" as const } : {}),
        // «Unisci» an icon in its own colour, with the row's other icons (his §172); «Ripristina»
        // too, before the bin (Q-465 (D1))
        ...(verb === "merge" ? { icon: "merge" as const } : {}),
        ...(verb === "restore" ? { icon: "refresh" as const } : {}),
        ...(verb === "merge"
          ? {
              pressed: joining === t.type + ":" + t.id,
              ...(joining === t.type + ":" + t.id ? { opened: joinIn(t) } : {}),
            }
          : {}),
        onClick: () =>
          verb === "merge"
            ? setJoining((j) => (j === t.type + ":" + t.id ? null : t.type + ":" + t.id))
            : void act(t, verb).then((done) => {
                if (done) router.refresh();
              }),
      };
    });

  const sheet = page && (
    <page.Merge
      open={merging !== null}
      keep={merging?.title ?? ""}
      candidates={merging?.others ?? []}
      hour={hour}
      findLabel={objects.find(merging?.typeName ?? "")}
      preview={(o) =>
        merging
          ? server.mergePreview(merging.type, merging.id, o.id)
          : Promise.resolve([])
      }
      onConfirm={async (o) => (merging ? join(merging, o.id) : null)}
      onClose={() => setMerging(null)}
    />
  );

  /** A change made in place (PAT-13): «Salvato · Annulla»; a refusal in his words, or null. */
  const saved = async (answer: Promise<Answer>): Promise<string | null> => {
    const r = await answer.catch(() => null);
    // it may be stored: said so, and the field keeps what was typed (`useValueEdit`)
    if (!r) return repeat.unanswered;
    if (!r.ok) return refusal(r.refused);
    say(common.states.saved + (r.doubt ?? ""), undoOf(r.undo));
    router.refresh();
    return null;
  };
  /** What a key did, in its own words, with «Annulla»; `undone`: told once it is put back. */
  const told = (text: string, token: string | null, undone?: () => void) =>
    say(
      text,
      token
        ? undoing(async () => {
            const r = await server.revert(token);
            if (r.ok) undone?.();
            return r;
          })
        : undefined,
    );
  /** One value saved in place. */
  const editValue = server.edit
    ? (type: string, id: string, key: string, value: number | string | boolean | null) =>
        saved(server.edit!(type, id, key, value))
    : undefined;
  /** A box's title renamed in place (his §241 (e)). */
  const rename = server.rename
    ? (type: string, id: string, name: string) => saved(server.rename!(type, id, name))
    : undefined;

  /** An answer whose refusal is already in his words: «Salvato · Annulla», or that refusal. */
  const said = async (answer: Promise<Answer>): Promise<string | null> => {
    const r = await answer.catch(() => null);
    if (!r) return repeat.unanswered;
    return r.ok ? saved(Promise.resolve(r)) : r.refused;
  };
  /** A kind or micro saved in place (his §224): «Salvato · Annulla»; a refusal, or null. */
  const editEstimate = server.brand
    ? (
        itemId: string,
        field: string,
        // null: the value taken away (a prep turned on again for the food, W-141 M3)
        value: number | null,
      ) => said(server.brand!.estimate(itemId, field, value))
    : undefined;
  /** Where a number comes from, said in its open tile (MOD-12). */
  const editSource = server.brand?.source
    ? (itemId: string, field: string, to: SourceKind) =>
        said(server.brand!.source!(itemId, field, to))
    : undefined;
  /** «Tipo» changed on its tile (W-56). */
  const turn = server.meal?.turn
    ? (id: string, to: TurnTo) => said(server.meal!.turn!(id, to))
    : undefined;

  /**
   * The bin of a held brand or confezione (Q-463 (M1)): one toast says what happened to it —
   * deleted, or archived when a line or a price names it (MOD-20) — with «Annulla».
   */
  const bins = server.brand?.bin;
  const bin = bins
    ? async (which: "brand" | "pack", id: string, name: string): Promise<void> => {
        const r = await bins[which](id).catch(() => null);
        if (!r) return say(refusal("lost"));
        if ("refused" in r) return say(r.refused);
        say(
          name +
            " · " +
            saidOf(r.how === "deleted" ? "delete" : "archive", name, r.stops),
          r.undo ? undoing(() => bins.back(r.undo!)) : undefined,
        );
        router.refresh();
      }
    : undefined;

  return {
    act,
    actions,
    sheet,
    toast,
    say,
    told,
    said,
    saved,
    editValue,
    editEstimate,
    editSource,
    rename,
    turn,
    bin,
  };
}
