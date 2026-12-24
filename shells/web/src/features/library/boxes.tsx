"use client";
/**
 * The Library's things as the one `PlanBox` (Deliver ③, §132): each type gives only its data, by
 * slot key; `planBox` checks and shapes it, the kit draws it (PAT-30, PAT-108). Replaces the
 * per-type `FoodBox` and `ExerciseBox` (undo: them, in git before §132).
 */
import type { Doubt } from "@lifeos/core/food/plausible";
import { mealNutrients } from "@/features/food/composer";
import { per100Of, perDose } from "@lifeos/core/food/intake";
import { packOwnValue } from "@lifeos/core/food/pack-label";
import { OFF_EXTRAS, type OffExtra } from "@lifeos/core/food/off";
import {
  F,
  ICONS,
  IngredientTable,
  InfoTile,
  KCAL,
  MICRO,
  Nutrients,
  PlanBox,
  Preview,
  type BoxEntry,
  type Fact,
  type PlanMeasures,
  type NutrientsData,
  type PlanAction,
  type PlanHalves,
  energyStrip,
  brandTint,
  SHUT_ROW,
  Say,
} from "@lifeos/kit";
import { boughtText, OFF_OWN, PREP_PREFIX } from "@lifeos/core/food/states";
import { brandFace } from "@/features/box/brand-choice";
import { planBox, type At } from "@/features/box/plan";
import { estimateField, FIELD } from "@/features/box/typed-field";
import { useCodeBand, type BarcodeAnswer } from "./code-band";
import { useCodePreview } from "./code-preview";
import { useFoodPreps } from "./food-preps";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { food as foodWords } from "@/i18n/food";
import { pickProduct, type FoodView, type LibraryRow, type Product } from "./library";
import { useCallback, useEffect, useState } from "react";

type Shown = { data: NutrientsData; nova?: number; partial?: true };
type Used = NonNullable<FoodView["food"]["usedIn"]>;
// Its nutrients are its bars, its NOVA a fact tile (§152, §218): no doors, never twice.
/** Each tile under its slot: its key's head («pack:<id>» → pack, «usual:<ruolo>» → usual). */
const bySlot = (fs: Fact[]): At<Fact>[] =>
  fs.map((f) => ({ ...f, slot: f.key.split(":")[0]! }));
const W = foodWords.brands;

/**
 * Its other values as tiles (his §217–§218: all shown, each label value edited in place): the
 * limits, NOVA, its price, its packs, its group.
 */
type Packs = NonNullable<Product["packs"]>;
/** A brand's packs changed in place (his §221): one added, or one's size. */
type PackSave = {
  add: (size: number) => Promise<string | null>;
  set: (formatId: string, size: number) => Promise<string | null>;
  /** A pack's price in € (his Q-52 (a)). */
  price?: (formatId: string, euros: number) => Promise<string | null>;
};
function facts(
  v: Record<string, number>,
  perKg: number | null,
  save: Save | undefined,
  packs?: Packs,
  group?: Group,
  pack?: PackSave,
): Fact[] {
  const label = (k: string, name: string, unit: string): Fact => ({
    key: k,
    label: name,
    shown: v[k] !== undefined ? F.num(v[k], unit) : "—",
    ...(save ? { edit: { value: v[k] ?? 0, save: (n: number) => save(k, n) } } : {}),
  });
  // sugars, saturi and sale sit with the macros now (W-40 zone 4)
  return [
    label("nova", W.facts.nova, ""),
    // the share eaten of what he weighs (FD-09): «—» is all of it
    label("edible", W.facts.edible, "%"),
    {
      key: "price",
      label: W.facts.price,
      shown: perKg !== null ? F.num(perKg, "€") : "—",
      // his §221: a plain field, €/kg typed, kept as cents per 100 — while no pack has a price;
      // then it comes from them (his Q-52 (a)) and is not typed here
      ...(save && !(packs ?? []).some((p) => p.cents)
        ? { edit: { value: perKg ?? 0, save: (n: number) => save("cents", n * 10) } }
        : {}),
    },
    // a brand: each pack its tile, its size changed in place, «+» at their head adds one (his §221);
    // the food itself: all its brands's packs, shown
    ...(pack
      ? [
          // «+» first, before the packs it adds to (VIS-110: never at the end)
          {
            key: "pack:new",
            label: W.facts.packs,
            shown: W.facts.newPack,
            edit: { value: 0, save: (n: number) => pack.add(n) },
          },
          ...(packs ?? []).flatMap((p): Fact[] => [
            {
              key: "pack:" + p.id,
              label: W.facts.pack,
              shown: p.name,
              ...(p.size !== null
                ? { edit: { value: p.size, save: (n: number) => pack.set(p.id, n) } }
                : {}),
            },
            // its price beside it, held to type it (his Q-52 (a)); a pack needs its size first
            ...(p.size !== null && pack.price
              ? [
                  {
                    key: "packprice:" + p.id,
                    label: W.facts.packPrice(p.name),
                    shown: p.cents ? F.num(p.cents / 100, "€") : "—",
                    edit: {
                      value: p.cents ? p.cents / 100 : 0,
                      save: (n: number) => pack.price!(p.id, n),
                    },
                  },
                ]
              : []),
            // its «Valore per euro» from that price (his Q-55 (a)): computed, never typed
            ...(p.value !== undefined
              ? [
                  {
                    key: "packvalue:" + p.id,
                    label: W.facts.packValue(p.name),
                    shown: W.facts.outOf100(p.value),
                  },
                ]
              : []),
          ]),
        ]
      : packs?.length
        ? [
            {
              key: "packs",
              label: W.facts.packs,
              shown: packs.map((p) => p.name).join(" · "),
            },
          ]
        : []),
    // held, the group is the drop-down of the icons' groups (Q-51 (a), his §311)
    ...(group
      ? [
          {
            key: "group",
            label: W.facts.group,
            shown: group.word,
            // a tap says what the group is and what it changes (Q-304 (a))
            ...(group.key
              ? { about: { of: "group:" + group.key, title: group.word } }
              : {}),
            ...(group.save
              ? {
                  choose: {
                    value: group.key,
                    options: GROUPS,
                    // each group's «cos'è» in the row (Q-507 (C))
                    of: "group",
                    save: group.save,
                  },
                }
              : {}),
          },
        ]
      : []),
  ];
}

/** A food's group: its key, its word, its save (Q-51 (a)). */
type Group = {
  key: string;
  word: string;
  save?: (key: string) => Promise<string | null>;
};
/** The groups he picks from: the icons' list, in its order (VIS-30). */
const GROUPS = Object.entries(ICONS.foodGroups).map(([value, [label]]) => ({
  value,
  label,
}));

/**
 * «Di solito» (PAT-107, his §311): his usual quantity first, then each meal's when they differ;
 * any of them typed sets his own, which then wins in every meal (MOD-51).
 */
function usualFacts(
  usual: LibraryRow["usual"],
  unit: string,
  save: Save | undefined,
): Fact[] {
  if (!usual) return [];
  const edit = (value: number) =>
    save ? { edit: { value, save: (n: number) => save("dose", n) } } : {};
  return [
    {
      key: "usual",
      label: usual.set ? W.facts.mine : W.facts.usual,
      shown: F.num(usual.value, unit),
      ...edit(usual.value),
    },
    ...usual.roles.map((r) => ({
      key: "usual:" + r.role,
      label: W.facts.roles[r.role],
      shown: F.num(r.value, unit),
      ...edit(r.value),
    })),
  ];
}

/** «Caffeina», «Creatina» of an assunzione's dose: each with its unit (FD-65). */
const CARRIED = [
  ["caffeine", "mg"],
  ["creatine", "g"],
] as const;

/**
 * An assunzione's dose (FD-64, W-42), after «Di solito», which is what one weighs: what it is
 * called, and what it carries, typed for one dose and kept per 100.
 */
export function doseFacts(
  intake: NonNullable<FoodView["food"]["intake"]>,
  dose: number,
  edible: number | undefined,
  save: {
    name?: (name: string) => Promise<string | null>;
    carried?: (field: string, per100: number) => Promise<string | null>;
  },
): Fact[] {
  return [
    {
      key: "doseName",
      label: W.facts.doseName,
      shown: intake.doseName ?? "—",
      ...(save.name ? { text: { value: intake.doseName ?? "", save: save.name } } : {}),
    },
    ...CARRIED.map(([key, unit]): Fact => {
      const per100 = intake.per100[key];
      const now = per100 === undefined ? undefined : perDose(per100, dose, edible);
      return {
        key,
        label: W.facts.inDose[key],
        shown: now === undefined ? "—" : F.num(now, unit),
        ...(save.carried
          ? {
              edit: {
                value: now ?? NaN,
                save: (n: number) => save.carried!(key, per100Of(n, dose, edible)),
              },
            }
          : {}),
      };
    }),
  ];
}

/** «Nutrienti» (the measure picked, in depth) | «Usato in» (the meals with it), his §217. */
function halves(
  x: Shown,
  used: Used | undefined,
  unit: string,
  /** Each kind and micro changed in place on this food or brand (his §224). */
  saveEstimate?: (field: string, value: number) => Promise<string | null>,
): PlanHalves {
  const edit = saveEstimate
    ? {
        edit: {
          save: (key: string, n: number) => {
            const f = estimateField(key);
            if (f === "na") return Promise.resolve(foodWords.brands.sodium);
            return f ? saveEstimate(f, n) : Promise.resolve(null);
          },
        },
      }
    : {};
  return {
    made: W.halves.made,
    parts: W.halves.parts,
    first: KCAL,
    panel: (picked) =>
      picked === MICRO || picked === KCAL ? (
        <Nutrients
          key={picked}
          data={x.data}
          chips={false}
          focus={picked}
          partial={!!x.partial}
          {...edit}
        />
      ) : picked ? (
        <Nutrients
          key={picked}
          data={x.data}
          part="main"
          chips={false}
          focus={picked}
          {...edit}
        />
      ) : x.partial && !used?.length ? (
        <Say as="waiting" />
      ) : (
        <UsedIn used={used} amount={(q) => F.num(q, unit)} />
      ),
  };
}

/** «Usato in»: the pasti with it, and how much of it (his §217); a food's, a stima's (W-56). */
export function UsedIn({
  used,
  amount,
}: {
  used: Used | undefined;
  amount: (quantity: number) => string;
}) {
  if (!used?.length) return <InfoTile text={W.halves.none} />;
  return (
    <IngredientTable
      rows={used.map((u) => ({
        key: u.key,
        name: u.name,
        amount: amount(u.quantity),
        value: u.quantity,
        unit: "",
        editable: false,
        href: u.href,
      }))}
      onSet={() => {}}
      onRemove={() => {}}
      words={{ add: "", edit: (n) => n, remove: "" }}
    />
  );
}
/** While the box reads (PAT-71, W-251): the numbers the list already holds, drawn at once; its
 *  micros, still read, wait in their own tile. */
const early = (values: Readonly<Record<string, number>>): Shown => ({
  data: { ...mealNutrients(values), kcal: { v: values["kcal"] ?? 0 } },
  partial: true,
});

/** The facts a doubt involves, outlined «da controllare» (FD-08). */
const marked = (fs: Fact[], ds: readonly Doubt[] | undefined): Fact[] => {
  // a pair that cannot be marks both; a sum (over 100 g) names its values in the tile only
  const odd = new Set(
    (ds ?? []).filter((d) => d.why !== "over100").flatMap((d) => d.fields as string[]),
  );
  return odd.size ? fs.map((f) => (odd.has(f.key) ? { ...f, doubt: true } : f)) : fs;
};

/** Each doubt in his words, after «Da controllare» (FD-08, his §227 (2)). */
export function doubtWords(d: Doubt): string {
  const w = W.doubt;
  switch (d.why) {
    case "sugars":
      return w.sugars;
    case "saturated":
      return w.saturated;
    case "over100":
      return w.over100(F.num(d.total, "g"));
    case "kcal":
      return w.kcal(F.num(d.expected, "kcal"));
    case "micro":
      return w.micro(OFF_EXTRAS[d.micro as OffExtra]?.[3] ?? d.micro, d.times);
  }
}

/** A food with no barcode band asks nothing (the hook is always there, the band not). */
const noLookup = (): Promise<BarcodeAnswer> => Promise.resolve({ status: "missing" });

type Save = (key: string, value: number) => Promise<string | null>;
/**
 * Its measures per 100 — kcal, the four macros, Micro — picked like a meal's and linked to its score
 * (§200); with `save`, the picked one's number edited in place (his §197, PAT-13).
 */
const measures = (
  x: Shown,
  save?: Save,
): Extract<PlanMeasures, { nutrients: unknown }> => ({
  nutrients: x.data,
  ...(x.partial ? { partial: true } : {}),
  ...(save ? { save } : {}),
});

/**
 * A food: its nutrients and NOVA; with brands, each a variant with its own number, score and slots,
 * the one picked by `pickProduct` on at first (his 20 Nov, §130).
 */
export function FoodPlanBox({
  r,
  entry,
  value,
  actions,
  onAddBrand,
  onEdit,
  onPack,
  onPackPrice,
  onEstimate,
  onCode,
  sources,
  startOpen,
  onRename,
  onRenameBrand,
  onBin,
  onGroup,
  onStart,
  onDoseName,
  onOpen,
  stamp,
}: {
  /** The bin of a held brand or confezione, by its id; its name for the toast (Q-463 (M1)). */
  onBin?: (which: "brand" | "pack", id: string, name: string) => void;
  /** Its box read when it opens (W-10): nutrients, «Usato in», doubts, each brand's. */
  onOpen?: () => Promise<FoodView | null>;
  /** The page's render: a save refreshes the page, and an open box reads itself again. */
  stamp?: string;
  /** Its group picked in place (Q-51 (a)): by the food's id; a refusal, or null. */
  onGroup?: (foodId: string, group: string) => Promise<string | null>;
  /** A long press on the title renames it (his §241 (e)): a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  /** A long press on a brand's tile renames it (his §311): by its id; a refusal, or null. */
  onRenameBrand?: (id: string, name: string) => Promise<string | null>;
  /** The barcode band's lookup and «Aggiungi come marca» (his §226). */
  onCode?: Pick<NonNullable<VerbServer["brand"]>, "lookup" | "fromCode" | "offer">;
  /** A kind or micro per 100 typed in place, on the food or the brand (his §224). */
  onEstimate?: (
    itemId: string,
    field: string,
    value: number | null,
  ) => Promise<string | null>;
  /** How the food is bought, set on it (W-141 M2). */
  onStart?: (foodId: string, start: string) => Promise<string | null>;
  /** What an assunzione's dose is called, typed on its tile (W-42): a refusal, or null. */
  onDoseName?: (foodId: string, name: string) => Promise<string | null>;
  /** A brand's packs in place (his §221). */
  onPack?: Pick<NonNullable<VerbServer["brand"]>, "addPack"> & {
    setPack: (formatId: string, size: number, unit: "g" | "ml") => Promise<string | null>;
  };
  /** A pack's price in € typed in place, «Salvato · Annulla» said (his Q-52 (a)). */
  onPackPrice?: (formatId: string, euros: number) => Promise<string | null>;
  actions: PlanAction[];
  /** Open from the start (`?cerca=` named it, his §210). */
  startOpen?: boolean;
  /** One value per 100 saved in place, by type and id; a refusal, or null (PAT-13). */
  onEdit?: (
    type: string,
    id: string,
    key: string,
    /** null: the field removed (a confezione typed equal to its brand, Q-194 (a)). */
    value: number | null,
  ) => Promise<string | null>;
  /** Each criterion's measures (its score is a meal's, §198). */
  sources?: Record<string, string[]>;
  /** «+» on its brands (§197): a new one named so, from the most used; a refusal, or null. */
  onAddBrand?: (
    foodId: string,
    name: string,
    fromId: string | null,
  ) => Promise<string | null>;
  r: LibraryRow & { food: NonNullable<LibraryRow["food"]> };
  entry: BoxEntry;
  /** The head's number for a set of values per 100 (the list's sort). */
  value: (values: Record<string, number>) => string | null;
}) {
  // a barcode's preview (Q-464 (P1)): the box as the code would leave it, nothing written
  const cp = useCodePreview(r, onCode?.offer);
  const ps = cp.products;
  // read on open (W-10); meanwhile its values, packs and group, a shimmer where the bars go
  const [read, setView] = useState<FoodView | null>(null);
  const view = cp.view(read);
  const [open, setOpen] = useState(false);
  // once per open and per page render (a save refreshes the page): a late answer dropped
  useEffect(() => {
    if (!open || !onOpen) return;
    let live = true;
    void onOpen().then((v) => live && setView(v));
    return () => {
      live = false;
    };
    // as the mount of a reader keyed by the stamp was
  }, [open, stamp]);
  // its barcode band's state lives here, the box draws the band (PAT-108); shut, it starts again
  const code = useCodeBand({
    ...(r.foodId ? { foodId: r.foodId } : {}),
    lookup: onCode?.lookup ?? noLookup,
    make: {
      label: cp.preview ? foodWords.brands.code.confirm : foodWords.brands.code.add,
      run: (c) =>
        onCode && r.foodId
          ? onCode.fromCode(r.foodId, c, cp.keep).then((x) => (x.ok && cp.leave(), x))
          : Promise.resolve({ ok: false, say: "" }),
      ...(cp.preview ? { preview: cp.preview } : {}),
    },
  });
  const { reset } = code;
  const onOpened = useCallback(
    (o: boolean) => {
      setOpen(o);
      if (!o) reset();
      if (!o) cp.leave();
    },
    [reset],
  );
  const own = view?.food;
  const isHeld = (field: string) => own?.held?.includes(field) ?? false;
  const unit = r.unit === "ml" ? "ml" : "g";
  // what it is when bought, set whole from its lock's chips (W-166; Q-456 (a))
  const buy =
    onStart && r.foodId
      ? (marks: readonly string[]) => void onStart(r.foodId!, boughtText(marks))
      : undefined;
  const preps = useFoodPreps(
    r.name,
    own?.stati,
    (prep, micro, kept) =>
      onEstimate && r.foodId
        ? onEstimate(r.foodId, PREP_PREFIX + prep + "." + micro, kept)
        : null,
    {
      ...(buy ? { buy } : {}),
      // a prep off for this food (W-141 M3): a hold on its tile, and on again
      ...(onEstimate && r.foodId
        ? {
            off: (key: string, off: boolean) =>
              void onEstimate(
                r.foodId!,
                PREP_PREFIX + key + "." + OFF_OWN,
                off ? 1 : null,
              ),
          }
        : {}),
    },
  );
  const group = r.of?.["group"];
  const groupWord = group ? ICONS.foodGroups[group]?.[0] : undefined;
  const cents = r.values["cents"];
  const groupFact: Group | undefined =
    groupWord !== undefined || (onGroup && r.foodId)
      ? {
          key: group ?? "",
          word: groupWord ?? "—",
          ...(onGroup && r.foodId ? { save: (g: string) => onGroup(r.foodId!, g) } : {}),
        }
      : undefined;
  // each brand keeps its colour while a preview adds one: the new one's last (Q-464)
  const order = [
    ...(r.products ?? []).map((p) => p.key).sort(),
    ...ps.filter((p) => cp.isNew(p.key)).map((p) => p.key),
  ];
  const variant = (p: Product) => {
    // a brand not written yet (a barcode's preview, Q-464 (P1)): no key of it writes
    const pid = cp.isNew(p.key) ? undefined : p.id;
    const shown =
      view?.products[p.key] ??
      (own ? { ...own, ...(r.score ? { score: r.score } : {}) } : undefined);
    return {
      key: p.key,
      label: p.name,
      ...(cp.isNew(p.key) ? { planned: true as const } : {}),
      tint: brandTint(order.indexOf(p.key)),
      // small its kcal, score and strip; touched its «€/kg» too (W-214, Q-646 (a))
      ...brandFace(
        p.values,
        p.perKg === null
          ? []
          : [F.num(p.perKg, "€") + "/" + (unit === "ml" ? "l" : "kg")],
        view?.products[p.key]?.score?.value ?? p.voto,
      ),
      // its € tile (Q-237 (a)): what his usual amount of this brand costs
      ...(p.perKg !== null && p.usual
        ? {
            price: {
              v: "≈ " + F.num(Math.round((p.usual.value * p.perKg) / 10) / 100, "€"),
              w: F.num(p.usual.value, unit),
            },
          }
        : {}),
      ...(onRenameBrand && pid
        ? { onRename: (name: string) => onRenameBrand(pid!, name) }
        : {}),
      ...(onBin && pid ? { onRemove: () => onBin("brand", pid!, p.name) } : {}),
      head: {
        ...(value(p.values) === null ? {} : { value: value(p.values)! }),
        ...(shown ? { strip: energyStrip(shown.data) } : {}),
        ...(shown?.score ? { score: shown.score } : {}),
      },
      // a brand's own, by slot key, through the one door (PAT-108, Q-75 (a))
      ...planBox("product", {
        misure: shown
          ? { slot: "nutrients", ...measures(shown, saver("product", pid)) }
          : { slot: "nutrients", ...measures(early(p.values)) },
        // its own usual first; typed, it sets his own on the food (PAT-107)
        facts: bySlot([
          ...usualFacts(p.usual, unit, saver("food", r.foodId)),
          ...marked(
            // the packs and the price are the row under the brand now (W-40 zone 1)
            facts(p.values, null, saver("product", pid), undefined, groupFact).filter(
              (f) => f.key !== "price",
            ),
            own?.doubts,
          ),
        ]),
      }),
      // its packs, one level down: each its size and its price (W-40 zone 1, Q-153 (a))
      children: {
        items: (p.packs ?? []).map((k) => ({
          ...(cp.isNewPack(k.id) ? { planned: true as const } : {}),
          key: k.id,
          label: k.name,
          tint: brandTint(order.indexOf(p.key), "confezione"),
          ...(k.code ? { code: k.code } : {}),
          // held, its price in € (his Q-52 (a)); a pack needs its size first
          ...(onPackPrice && k.size !== null && !cp.isNewPack(k.id)
            ? {
                edit: {
                  value: k.cents ? k.cents / 100 : 0,
                  digits: 2,
                  label: W.facts.packPrice(k.name),
                  save: (n: number) => onPackPrice(k.id, n),
                  // its own tile, tapped (Q-437 (a))
                  own: { none: W.facts.packNoPrice },
                },
              }
            : {}),
          ...(k.cents ? { meta: F.num(k.cents / 100, "€") } : {}),
          // held: its grams typed in its place, its bin (Q-463 (M1))
          ...(onPack && k.size !== null && !cp.isNewPack(k.id)
            ? {
                size: {
                  value: k.size,
                  label: W.facts.packSize,
                  save: (n: number) => onPack.setPack(k.id, n, unit),
                },
              }
            : {}),
          ...(onBin && !cp.isNewPack(k.id)
            ? { onRemove: () => onBin("pack", k.id, k.name) }
            : {}),
        })),
        ...(onPack && pid
          ? {
              onAdd: (name: string) => {
                const n = Number(name.replace(",", ".").replace(/[^0-9.]/g, ""));
                return n > 0
                  ? onPack.addPack(pid!, n, unit)
                  : Promise.resolve(W.facts.packNeedsSize);
              },
            }
          : {}),
        words: { row: W.facts.packs, add: W.facts.newPack, name: W.facts.packSize },
        // each confezione its own measures when picked: its label where it differs (Q-153 (a)),
        // the brand's elsewhere; a value typed there is the confezione's (Q-194 (a))
        own: Object.fromEntries(
          (p.packs ?? []).flatMap((k) => {
            const x = view?.products[p.key]?.packs?.[k.id];
            const base = x ?? shown;
            if (!base) return [];
            return [
              [
                k.id,
                {
                  misure: measures(
                    base,
                    cp.isNewPack(k.id) ? undefined : packSaver(k.id, p.values, pid),
                  ),
                  ...(x
                    ? {
                        head: {
                          strip: energyStrip(x.data),
                          ...(x.score ? { score: x.score } : {}),
                        },
                      }
                    : {}),
                },
              ],
            ];
          }),
        ),
      },
      ...(shown
        ? {
            halves: halves(
              shown,
              own?.usedIn,
              unit,
              onEstimate && pid ? (f, n) => onEstimate(pid!, f, n) : undefined,
            ),
          }
        : { halves: halves(early(p.values), undefined, unit) }),
    };
  };
  const picked = cp.picked ?? pickProduct(ps)?.key;
  // a measure's field typed with a confezione picked: its own label, removed where it equals
  // the brand's (Q-194 (a))
  function packSaver(
    id: string,
    brand: Record<string, number>,
    brandId: string | undefined,
  ): Save | undefined {
    if (!onEdit) return undefined;
    return (key, n) => {
      // a confezione has no micros or kinds of its own: they are its brand's (W-52 (1))
      const est = estimate(brandId, key, n);
      if (est) return est;
      const field = FIELD[key] ?? key;
      return onEdit("format", id, field, packOwnValue(brand, field, n));
    };
  }
  // a measure's field saved on this food or on this brand (his §197: each has its own values)
  function saver(type: string, id: string | undefined): Save | undefined {
    if (!onEdit || !id) return undefined;
    return (key, n) => {
      // a micro or a kind typed on the skyline or a macro's columns is an estimate (his §224);
      // sent as a plain field it was dropped unsaid (W-52 (1), found 2 Dec)
      const est = estimate(id, key, n);
      if (est) return est;
      // a measure's cell key, or a fact's field as it is
      return onEdit(type, id, FIELD[key] ?? key, n);
    };
  }
  // the food's own with brands: a field they hold is theirs, refused here (ADR-0068, W-188)
  function ownSaver(): Save | undefined {
    const save = saver("food", r.foodId);
    return (
      save &&
      ((key, n) =>
        isHeld(estimateField(key) ?? FIELD[key] ?? key)
          ? Promise.resolve(foodWords.brands.held)
          : save(key, n))
    );
  }
  function estimate(id: string | undefined, key: string, n: number) {
    const f = estimateField(key);
    return f && onEstimate && id ? onEstimate(id, f, n) : null;
  }
  return (
    <Preview marks={cp.marks} onToggle={cp.toggle}>
      <PlanBox
        {...SHUT_ROW}
        {...(preps ? { stati: preps } : {})}
        prepsWaiting={!view && !!r.prepped}
        {...(startOpen ? { startOpen } : {})}
        {...(onRename ? { onRename } : {})}
        // shut, the meal's strip per 100 g: the macros split by kind (his §236)
        entry={{
          ...entry,
          ...(value(r.values) === null ? {} : { value: value(r.values)! }),
          strip: r.food.strip,
        }}
        actions={actions}
        // its € tile (Q-237 (a)): what his usual amount costs, its brand and confezione lit on tap
        {...(cents && r.usual
          ? {
              price: {
                v: "≈ " + F.num(Math.round((r.usual.value * cents) / 100) / 100, "€"),
                w: F.num(r.usual.value, unit),
              },
            }
          : {})}
        // everything by slot key, through the one door (PAT-108, Q-75 (a))
        {...planBox("food", {
          misure: own
            ? { slot: "nutrients", ...measures(own, ownSaver()) }
            : { slot: "nutrients", ...measures(early(r.values)) },
          facts: bySlot([
            ...usualFacts(r.usual, unit, saver("food", r.foodId)),
            ...(own?.intake && r.usual
              ? doseFacts(own.intake, r.usual.value, r.values["edible"], {
                  ...(onDoseName && r.foodId
                    ? { name: (n: string) => onDoseName(r.foodId!, n) }
                    : {}),
                  ...(onEstimate && r.foodId
                    ? {
                        carried: (f: string, n: number) =>
                          isHeld(f)
                            ? Promise.resolve(foodWords.brands.held)
                            : onEstimate(r.foodId!, f, n),
                      }
                    : {}),
                })
              : []),
            ...marked(
              facts(
                r.values,
                cents !== undefined ? cents / 10 : null,
                ownSaver(),
                ps.flatMap((p) => p.packs ?? []),
                groupFact,
              ),
              own?.doubts,
            ),
          ]),
          // what does not sit together (FD-08), then its barcode band, under its values (his §226)
          bands: [
            ...(own?.doubts?.length
              ? [
                  {
                    slot: "doubts",
                    key: "doubts",
                    note: {
                      title: W.doubt.title,
                      text: own.doubts.map(doubtWords).join(" · "),
                      doubt: true,
                    },
                  },
                ]
              : []),
            ...(onCode && r.foodId
              ? [{ slot: "code", key: "code", barcode: code.band }]
              : []),
          ],
        })}
        factsLabel={W.facts.row}
        onOpened={onOpened}
        {...(own
          ? {
              halves: halves(
                own,
                own.usedIn,
                unit,
                onEstimate && r.foodId
                  ? (f, n) =>
                      isHeld(f)
                        ? Promise.resolve(foodWords.brands.held)
                        : onEstimate(r.foodId!, f, n)
                  : undefined,
              ),
            }
          : { halves: halves(early(r.values), undefined, unit) })}
        {...(sources ? { sources } : {})}
        variantsLabel={foodWords.brands.title}
        variantWords={{
          add: foodWords.brands.add,
          name: foodWords.brands.newName,
          rename: foodWords.brands.rename,
        }}
        {...(onAddBrand && r.foodId
          ? {
              onAddVariant: (name: string) =>
                onAddBrand(r.foodId!, name, pickProduct(ps)?.id ?? null),
            }
          : {})}
        {...(ps.length > 0
          ? {
              variants: ps.map(variant),
              ...(picked ? { picked } : {}),
            }
          : {})}
      />
    </Preview>
  );
}
