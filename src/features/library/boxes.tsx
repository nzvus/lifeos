"use client";
/**
 * The Elenco's things as the one `PlanBox` (Deliver ③, §132): each type gives only its data, by
 * slot key; `planBox` checks and shapes it, the kit draws it (PAT-30, PAT-108). Replaces the
 * per-type `FoodBox` and `ExerciseBox` (undo: them, in git before §132).
 */
import type { Doubt } from "@/core/food/plausible";
import { packOwnValue } from "@/core/food/pack-label";
import { OFF_EXTRAS, type OffExtra } from "@/core/food/off";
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
  type PlanMisure,
  type NutrientsData,
  type PlanAction,
  type PlanHalves,
  energyStrip,
  brandTint,
  SHUT_ROW,
} from "@lifeos/kit";
import { boughtText, OFF_OWN, STATO_PREFIX } from "@/core/food/states";
import { planBox, type At } from "@/features/box/plan";
import { useCodeBand, type BarcodeAnswer } from "./code-band";
import { useCodePreview } from "./code-preview";
import { useCiboStati } from "./cibo-stati";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { food as foodWords } from "@/i18n/food";
import {
  brandSaysPerKg,
  pickProduct,
  type FoodView,
  type LibraryRow,
  type Product,
} from "./library";
import { useCallback, useEffect, useState } from "react";

type Shown = { data: NutrientsData; nova?: number };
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
/** A marca's packs changed in place (his §221): one added, or one's size. */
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
  // zuccheri, saturi and sale sit with the macros now (W-40 zone 4)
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
    // a marca: each pack its tile, its size changed in place, «+» at their head adds one (his §221);
    // the cibo itself: all its marche's packs, shown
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
            // a tap says what the gruppo is and what it changes (Q-304 (a))
            ...(group.key
              ? { about: { of: "group:" + group.key, title: group.word } }
              : {}),
            ...(group.save
              ? {
                  choose: {
                    value: group.key,
                    options: GROUPS,
                    // each gruppo's «cos'è» in the row (Q-507 (C))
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

/** A cibo's group: its key, its word, its save (Q-51 (a)). */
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

/** «Nutrienti» (the misura picked, in depth) | «Usato in» (the pasti with it), his §217. */
/** The focus views' keys → the catalog's fields: «micro:vitD», «kind:fiber:pectin» (his §224). */
const estimateField = (key: string): string | null => {
  const [kind, a, b] = key.split(":");
  if (kind === "micro" && a) return a;
  if (kind === "kind" && a && b) return (FIELD[a] ?? a) + "_" + b;
  return null;
};

function halves(
  x: Shown,
  used: Used | undefined,
  unit: string,
  /** Each kind and micro changed in place on this cibo or marca (his §224). */
  saveEstimate?: (field: string, value: number) => Promise<string | null>,
): PlanHalves {
  const edit = saveEstimate
    ? {
        edit: {
          save: (key: string, n: number) => {
            const f = estimateField(key);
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
        <Nutrients key={picked} data={x.data} chips={false} focus={picked} {...edit} />
      ) : picked ? (
        <Nutrients
          key={picked}
          data={x.data}
          part="main"
          chips={false}
          focus={picked}
          {...edit}
        />
      ) : used?.length ? (
        <IngredientTable
          rows={used.map((u) => ({
            key: u.key,
            name: u.name,
            amount: F.num(u.quantity, unit),
            value: u.quantity,
            unit,
            shares: [],
            editable: false,
            href: u.href,
          }))}
          onSet={() => {}}
          onRemove={() => {}}
          words={{ add: "", edit: (n) => n, remove: "" }}
        />
      ) : (
        <InfoTile text={W.halves.none} />
      ),
  };
}
/** While the box reads its bars (PAT-71): the kit draws a shimmer of what comes. */
const waiting = { waiting: true } as const;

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

/** A cibo with no barcode band asks nothing (the hook is always there, the band not). */
const noLookup = (): Promise<BarcodeAnswer> => Promise.resolve({ status: "missing" });

/** A misura's cell key → its field in the catalog (MOD-01; the kit says «fiber»). */
const FIELD: Record<string, string> = {
  kcal: "kcal",
  protein: "protein",
  carbs: "carbs",
  fat: "fat",
  fiber: "fibre",
};
type Save = (key: string, value: number) => Promise<string | null>;
/**
 * Its misure per 100 — kcal, the four macros, Micro — picked like a pasto's and linked to its voto
 * (§200); with `save`, the picked one's number edited in place (his §197, PAT-13).
 */
const misure = (x: Shown, save?: Save): Extract<PlanMisure, { nutrients: unknown }> => ({
  nutrients: x.data,
  ...(save ? { save } : {}),
});

/**
 * A cibo: its nutrients and NOVA; with marche, each a variant with its own number, voto and slots,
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
  onOpen,
  stamp,
}: {
  /** The bin of a held marca or confezione, by its id; its name for the toast (Q-463 (M1)). */
  onBin?: (which: "brand" | "pack", id: string, name: string) => void;
  /** Its box read when it opens (W-10): nutrients, «Usato in», doubts, each marca's. */
  onOpen?: () => Promise<FoodView | null>;
  /** The page's render: a save refreshes the page, and an open box reads itself again. */
  stamp?: string;
  /** Its group picked in place (Q-51 (a)): by the cibo's id; a refusal, or null. */
  onGroup?: (foodId: string, group: string) => Promise<string | null>;
  /** A long press on the title renames it (his §241 (e)): a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  /** A long press on a marca's tile renames it (his §311): by its id; a refusal, or null. */
  onRenameBrand?: (id: string, name: string) => Promise<string | null>;
  /** The barcode band's lookup and «Aggiungi come marca» (his §226). */
  onCode?: Pick<NonNullable<VerbServer["brand"]>, "lookup" | "fromCode" | "offer">;
  /** A kind or micro per 100 typed in place, on the cibo or the marca (his §224). */
  onEstimate?: (
    itemId: string,
    field: string,
    value: number | null,
  ) => Promise<string | null>;
  /** How the cibo is bought, set on it (W-141 M2). */
  onStart?: (foodId: string, start: string) => Promise<string | null>;
  /** A marca's packs in place (his §221). */
  onPack?: Pick<NonNullable<VerbServer["brand"]>, "addPack"> & {
    /** `before`: the grams it had, for the toast's «Annulla». */
    setPack: (
      formatId: string,
      size: number,
      unit: "g" | "ml",
      before: number,
    ) => Promise<string | null>;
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
    /** null: the field removed (a confezione typed equal to its marca, Q-194 (a)). */
    value: number | null,
  ) => Promise<string | null>;
  /** Each criterion's misure (its voto is a pasto's, §198). */
  sources?: Record<string, string[]>;
  /** «+» on its marche (§197): a new one named so, from the most used; a refusal, or null. */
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
  const stati = useCiboStati(
    r.name,
    own?.stati,
    (stato, micro, kept) =>
      onEstimate && r.foodId
        ? onEstimate(r.foodId, STATO_PREFIX + stato + "." + micro, kept)
        : null,
    {
      ...(buy ? { buy } : {}),
      // a stato off for this cibo (W-141 M3): a hold on its tile, and on again
      ...(onEstimate && r.foodId
        ? {
            off: (key: string, off: boolean) =>
              void onEstimate(
                r.foodId!,
                STATO_PREFIX + key + "." + OFF_OWN,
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
  // each marca keeps its colour while a preview adds one: the new one's last (Q-464)
  const order = [
    ...(r.products ?? []).map((p) => p.key).sort(),
    ...ps.filter((p) => cp.isNew(p.key)).map((p) => p.key),
  ];
  const variant = (p: Product) => {
    // a marca not written yet (a barcode's preview, Q-464 (P1)): no key of it writes
    const pid = cp.isNew(p.key) ? undefined : p.id;
    const shown =
      view?.products[p.key] ??
      (own ? { ...own, ...(r.score ? { score: r.score } : {}) } : undefined);
    return {
      key: p.key,
      label: p.name,
      ...(cp.isNew(p.key) ? { planned: true as const } : {}),
      tint: brandTint(order.indexOf(p.key)),
      // said once (Q-436 (a)): not where a confezione of it is priced
      ...(brandSaysPerKg(p) ? { meta: F.num(p.perKg!, "€") + "/kg" } : {}),
      // its € tile (Q-237 (a)): what his usual amount of this marca costs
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
      // a marca's own, by slot key, through the one door (PAT-108, Q-75 (a))
      ...planBox("product", {
        misure: shown
          ? { slot: "nutrients", ...misure(shown, saver("product", pid)) }
          : waiting,
        // its own usual first; typed, it sets his own on the cibo (PAT-107)
        facts: bySlot([
          ...usualFacts(p.usual, unit, saver("food", r.foodId)),
          ...marked(
            // the confezioni and the price are the row under the marca now (W-40 zone 1)
            facts(p.values, null, saver("product", pid), undefined, groupFact).filter(
              (f) => f.key !== "price",
            ),
            own?.doubts,
          ),
        ]),
      }),
      // its confezioni, one level down: each its size and its price (W-40 zone 1, Q-153 (a))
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
                  save: (n: number) => onPack.setPack(k.id, n, unit, k.size!),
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
        // each confezione its own misure when picked: its label where it differs (Q-153 (a)),
        // the marca's elsewhere; a value typed there is the confezione's (Q-194 (a))
        own: Object.fromEntries(
          (p.packs ?? []).flatMap((k) => {
            const x = view?.products[p.key]?.packs?.[k.id];
            const base = x ?? shown;
            if (!base) return [];
            return [
              [
                k.id,
                {
                  misure: misure(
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
        : {}),
    };
  };
  const picked = cp.picked ?? pickProduct(ps)?.key;
  // a misura's field typed with a confezione picked: its own label, removed where it equals
  // the marca's (Q-194 (a))
  function packSaver(
    id: string,
    marca: Record<string, number>,
    marcaId: string | undefined,
  ): Save | undefined {
    if (!onEdit) return undefined;
    return (key, n) => {
      // a confezione has no micros or kinds of its own: they are its marca's (W-52 (1))
      const est = estimate(marcaId, key, n);
      if (est) return est;
      const field = FIELD[key] ?? key;
      return onEdit("format", id, field, packOwnValue(marca, field, n));
    };
  }
  // a misura's field saved on this cibo or on this marca (his §197: each has its own values)
  function saver(type: string, id: string | undefined): Save | undefined {
    if (!onEdit || !id) return undefined;
    return (key, n) => {
      // a micro or a kind typed on the skyline or a macro's columns is an estimate (his §224);
      // sent as a plain field it was dropped unsaid (W-52 (1), found 2 Dec)
      const est = estimate(id, key, n);
      if (est) return est;
      // a misura's cell key, or a fact's field as it is
      return onEdit(type, id, FIELD[key] ?? key, n);
    };
  }
  // the cibo's own with marche: a field they hold is theirs, refused here (ADR-0068, W-188)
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
        {...(stati ? { stati } : {})}
        {...(startOpen ? { startOpen } : {})}
        {...(onRename ? { onRename } : {})}
        // shut, the pasto's strip per 100 g: the macros split by kind (his §236)
        entry={{
          ...entry,
          ...(value(r.values) === null ? {} : { value: value(r.values)! }),
          strip: r.food.strip,
        }}
        actions={actions}
        // its € tile (Q-237 (a)): what his usual amount costs, its marca and confezione lit on tap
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
          misure: own ? { slot: "nutrients", ...misure(own, ownSaver()) } : waiting,
          facts: bySlot([
            ...usualFacts(r.usual, unit, saver("food", r.foodId)),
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
          : {})}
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
        // its own first, the marche's mean, where there are two or more (Q-513 (a), ADR-0068)
        {...(ps.length > 1
          ? {
              variantsOwn: {
                label: foodWords.brands.ownTile.label,
                meta: foodWords.brands.ownTile.of(ps.length),
              },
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
