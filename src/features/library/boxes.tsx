/**
 * The Elenco's things as the one `PlanBox` (Deliver ③, §132): each type gives only its data, by
 * slot key; `planSlots` orders and shapes it, the kit draws it (PAT-30, VIS-102). Replaces the
 * per-type `FoodBox` and `ExerciseBox` (undo: them, in git before §132).
 */
import type { Doubt } from "@/core/food/plausible";
import { OFF_EXTRAS, type OffExtra } from "@/core/food/off";
import {
  F,
  ICONS,
  IngredientTable,
  KCAL,
  MICRO,
  Nutrients,
  PlanBox,
  type BoxEntry,
  type Fact,
  type MisureLink,
  type NutrientsData,
  type PlanAction,
  type PlanHalves,
  energyStrip,
} from "@lifeos/kit";
import { planSlots } from "@/features/box/slots";
import { CodeBand } from "./code-band";
import type { VerbServer } from "@/features/objects/use-object-verbs";
import { food as foodWords } from "@/i18n/food";
import {
  EQUIPMENT_WORDS,
  EXERCISE_FIELDS,
  PATTERN_WORDS,
  SIDES_WORDS,
  training,
} from "@/i18n/training";
import { pickProduct, type LibraryRow, type Product } from "./library";

type Shown = { data: NutrientsData; nova?: number };
type Used = NonNullable<NonNullable<LibraryRow["food"]>["usedIn"]>;
// Its nutrients are its bars, its NOVA a fact tile (§152, §218): no doors, never twice.
const foodSlots = () => planSlots("food", {});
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
  return [
    label("sugars", W.facts.sugars, "g"),
    label("saturatedFat", W.facts.sat, "g"),
    label("salt", W.facts.salt, "g"),
    label("nova", W.facts.nova, ""),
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
    // a marca: each pack its tile, its size changed in place, «+» adds one (his §221);
    // the cibo itself: all its marche's packs, shown
    ...(pack
      ? [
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
          {
            key: "pack:new",
            label: W.facts.packs,
            shown: W.facts.newPack,
            edit: { value: 0, save: (n: number) => pack.add(n) },
          },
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
            ...(group.save
              ? {
                  choose: {
                    value: group.key,
                    options: GROUPS,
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
        <p className="k-infotile">{W.halves.none}</p>
      ),
  };
}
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
    case "kinds":
      return w.kinds(w.macros[d.macro] ?? d.macro, F.num(d.sum, "g"));
    case "micro":
      return w.micro(OFF_EXTRAS[d.micro as OffExtra]?.[3] ?? d.micro, d.times);
  }
}

function DoubtTile({ doubts }: { doubts: readonly Doubt[] }) {
  return (
    <p className="k-infotile doubt" role="note">
      <b>{W.doubt.title}</b>: {doubts.map(doubtWords).join(" · ")}
    </p>
  );
}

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
const misure = (x: Shown, save?: Save) =>
  function Misure(l: MisureLink) {
    return (
      <Nutrients
        data={x.data}
        part="main"
        chips={false}
        inline
        picked={l.picked}
        onPick={l.onPick}
        {...(l.cells ? { cells: l.cells } : {})}
        {...(save ? { edit: { save } } : {})}
      />
    );
  };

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
  onGroup,
}: {
  /** Its group picked in place (Q-51 (a)): by the cibo's id; a refusal, or null. */
  onGroup?: (foodId: string, group: string) => Promise<string | null>;
  /** A long press on the title renames it (his §241 (e)): a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  /** A long press on a marca's tile renames it (his §311): by its id; a refusal, or null. */
  onRenameBrand?: (id: string, name: string) => Promise<string | null>;
  /** The barcode band's lookup and «Aggiungi come marca» (his §226). */
  onCode?: Pick<NonNullable<VerbServer["brand"]>, "lookup" | "fromCode">;
  /** A kind or micro per 100 typed in place, on the cibo or the marca (his §224). */
  onEstimate?: (itemId: string, field: string, value: number) => Promise<string | null>;
  /** A marca's packs in place (his §221). */
  onPack?: Pick<NonNullable<VerbServer["brand"]>, "addPack" | "setPack">;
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
    value: number,
  ) => Promise<string | null>;
  /** Each criterion's misure (its voto is a pasto's, §198). */
  sources?: Record<string, string[]>;
  /** «+» on its marche (§197): a new one named so, from the most used; a refusal, or null. */
  onAddBrand?: (
    foodId: string,
    name: string,
    fromId: string | null,
  ) => Promise<string | null>;
  r: LibraryRow & { food: Shown };
  entry: BoxEntry;
  /** The head's number for a set of values per 100 (the list's sort). */
  value: (values: Record<string, number>) => string | null;
}) {
  const ps = r.products ?? [];
  const unit = r.unit === "ml" ? "ml" : "g";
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
  const variant = (p: Product) => {
    const shown = p.box ?? { ...r.food, ...(r.score ? { score: r.score } : {}) };
    return {
      key: p.key,
      label: p.name,
      ...(p.perKg !== null ? { meta: F.num(p.perKg, "€") + "/kg" } : {}),
      ...(onRenameBrand && p.id
        ? { onRename: (name: string) => onRenameBrand(p.id!, name) }
        : {}),
      head: {
        ...(value(p.values) === null ? {} : { value: value(p.values)! }),
        strip: energyStrip(shown.data),
        ...(shown.score ? { score: shown.score } : {}),
      },
      slots: foodSlots(),
      misure: misure(shown, saver("product", p.id)),
      // its own usual first; typed, it sets his own on the cibo (PAT-107)
      facts: [
        ...usualFacts(p.usual, unit, saver("food", r.foodId)),
        ...marked(
          facts(
            p.values,
            p.perKg,
            saver("product", p.id),
            p.packs,
            // the cibo's group in each marca's row too: saved on the cibo (Q-51 (a))
            groupFact,
            onPack && p.id
              ? {
                  add: (n) => onPack.addPack(p.id!, n, unit),
                  set: (id, n) => onPack.setPack(id, n, unit),
                  ...(onPackPrice ? { price: onPackPrice } : {}),
                }
              : undefined,
          ),
          r.food.doubts,
        ),
      ],
      halves: halves(
        shown,
        r.food.usedIn,
        unit,
        onEstimate && p.id ? (f, n) => onEstimate(p.id!, f, n) : undefined,
      ),
    };
  };
  const picked = pickProduct(ps)?.key;
  // a misura's field saved on this cibo or on this marca (his §197: each has its own values)
  function saver(type: string, id: string | undefined): Save | undefined {
    if (!onEdit || !id) return undefined;
    return (key, n) => {
      // a misura's cell key, or a fact's field as it is
      return onEdit(type, id, FIELD[key] ?? key, n);
    };
  }
  return (
    <PlanBox
      density="row"
      lead={false}
      {...(startOpen ? { startOpen } : {})}
      {...(onRename ? { onRename } : {})}
      // shut, the pasto's strip per 100 g: the macros split by kind (his §236)
      entry={{
        ...entry,
        ...(value(r.values) === null ? {} : { value: value(r.values)! }),
        strip: energyStrip(r.food.data),
      }}
      actions={actions}
      slots={foodSlots()}
      misure={misure(r.food, saver("food", r.foodId))}
      facts={[
        ...usualFacts(r.usual, unit, saver("food", r.foodId)),
        ...marked(
          facts(
            r.values,
            cents !== undefined ? cents / 10 : null,
            saver("food", r.foodId),
            ps.flatMap((p) => p.packs ?? []),
            groupFact,
          ),
          r.food.doubts,
        ),
      ]}
      factsLabel={W.facts.row}
      // what does not sit together (FD-08), then its barcode band, under its values (his §226)
      {...(r.food.doubts?.length || (onCode && r.foodId)
        ? {
            between: (
              <>
                {r.food.doubts?.length ? <DoubtTile doubts={r.food.doubts} /> : null}
                {onCode && r.foodId && (
                  <CodeBand
                    foodId={r.foodId}
                    lookup={onCode.lookup}
                    make={{
                      label: foodWords.brands.code.add,
                      run: (c) => onCode.fromCode(r.foodId!, c),
                    }}
                  />
                )}
              </>
            ),
          }
        : {})}
      halves={halves(
        r.food,
        r.food.usedIn,
        unit,
        onEstimate && r.foodId ? (f, n) => onEstimate(r.foodId!, f, n) : undefined,
      )}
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
  );
}

const options = (w: Record<string, string>) =>
  Object.entries(w).map(([value, label]) => ({ value, label }));
/** A choice's word on its tile: its head only («Spinta orizzontale», not the examples). */
const head = (w: string) => w.split(" (")[0]!;

/**
 * An esercizio's own values as tiles (his §311, Q-51 (a)): movimento, attrezzo, lati held are
 * drop-downs; salto di carico and recupero held are numbers. «—» = not set (then learnt or from
 * the attrezzo, TR-02).
 */
function exerciseFacts(
  x: NonNullable<NonNullable<LibraryRow["exercise"]>["set"]>,
  save?: (key: string, value: string | number | null) => Promise<string | null>,
): Fact[] {
  const W = EXERCISE_FIELDS;
  const choice = (
    key: "pattern" | "equipment" | "sides",
    words: Record<string, string>,
  ) => ({
    key,
    label: W[key],
    shown: x[key] ? head(words[x[key]!] ?? x[key]!) : "—",
    ...(save
      ? {
          choose: {
            value: x[key] ?? "",
            options: options(words),
            // «—» first: back to not set, learnt again or from the attrezzo (his §315, TR-02)
            none: "—",
            save: (v: string) => save(key, v === "" ? null : v),
          },
        }
      : {}),
  });
  const num = (key: "loadStepKg" | "restS", unit: string) => ({
    key,
    label: W[key],
    shown: x[key] !== null ? F.num(x[key]!, unit) : "—",
    ...(save ? { edit: { value: x[key] ?? 0, save: (n: number) => save(key, n) } } : {}),
  });
  return [
    choice("pattern", PATTERN_WORDS),
    choice("equipment", EQUIPMENT_WORDS),
    choice("sides", SIDES_WORDS),
    num("loadStepKg", "kg"),
    num("restS", "s"),
  ];
}

/** An esercizio: its values as tiles (his §311), its e1RM as a trend (ATT-43). */
export function ExercisePlanBox({
  r,
  entry,
  actions,
  onRename,
  onEdit,
}: {
  /** One of its values saved in place (PAT-13): by key; a refusal, or null. */
  onEdit?: (key: string, value: string | number | null) => Promise<string | null>;
  /** A long press on the title renames it (his §241 (e), §311): a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  r: LibraryRow & { exercise: NonNullable<LibraryRow["exercise"]> };
  entry: BoxEntry;
  actions: PlanAction[];
}) {
  const { trend, facts, set } = r.exercise;
  const ys = trend.map((t) => t.v);
  const last = ys.at(-1);
  return (
    <PlanBox
      density="row"
      lead={false}
      {...(onRename ? { onRename } : {})}
      entry={entry}
      actions={actions}
      slots={planSlots("exercise", {
        ...(last !== undefined
          ? {
              e1rm: {
                value: F.num(last, "kg"),
                caption: training.exercise.e1rmTrend(ys.length),
                trend: {
                  x: trend.map((t, i) =>
                    i === 0 || i === trend.length - 1 ? F.day(t.d) : "",
                  ),
                  y: ys,
                  unit: "kg",
                  lo: Math.min(...ys),
                  hi: Math.max(...ys),
                  decimals: 1,
                },
              },
            }
          : {}),
        // with its own values, tiles in place of the words (his §311)
        ...(set ? {} : { facts: { words: facts } }),
      })}
      {...(set ? { facts: exerciseFacts(set, onEdit), factsLabel: W.facts.row } : {})}
    />
  );
}
