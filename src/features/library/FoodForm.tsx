"use client";
/**
 * A food's editor (V-07; the board IngredientEditor): «Nome e codici» (the
 * name, the unit of a new food), «Per 100 g» (each value a stepper, two by
 * two; NOVA from 1 to 4), saved by the server action the page passes.
 * Errors in words by field; what was typed is kept.
 */
import { useActionState, type ReactNode } from "react";
import { Field, Glyph, PageHeader } from "@lifeos/kit";
import { OFF_EXTRAS, type OffExtra } from "@/core/food/off";
import { FOOD_FIELDS } from "./library";

/** How much a stepper's − and + move each value (kcal by 10, salt by a tenth). */
const STEP: Record<string, number> = {
  kcal: 10,
  salt: 0.1,
  saturatedFat: 0.5,
  sugars: 0.5,
};

export type FoodFormState = {
  errors: Record<string, string>;
  values: Record<string, string>;
  n: number;
};

export function FoodForm({
  initial,
  unit,
  isNew = false,
  productOf,
  backHref,
  action,
  top,
}: {
  initial: Record<string, string>;
  unit: string;
  /** A new food: its unit is chosen here. */
  isNew?: boolean;
  /** A new product of this food (its name): a brand, and only the label's values. */
  productOf?: string;
  backHref: string;
  action: (s: FoodFormState, d: FormData) => Promise<FoodFormState>;
  /** Drawn under the header (a new food's barcode box). */
  top?: ReactNode;
}) {
  const [state, submit, pending] = useActionState(action, {
    errors: {},
    values: initial,
    n: 0,
  });
  const v = state.values;
  const e = state.errors;
  const extras = (Object.keys(OFF_EXTRAS) as OffExtra[]).filter(
    (k) => (v["x." + k] ?? "") !== "",
  );
  return (
    <form key={state.n} action={submit} className="k-page">
      <PageHeader
        title={
          productOf ? "Nuova marca" : isNew ? "Nuovo ingrediente" : "Modifica ingrediente"
        }
        context={productOf ?? initial["name"] ?? ""}
        back={{
          label:
            !isNew || productOf
              ? "Ingrediente"
              : backHref.startsWith("/aggiungi")
                ? "Pasto"
                : "Libreria",
          href: backHref,
        }}
        of={{ fam: "food" }}
      />
      {top}
      {v["barcode"] && <input type="hidden" name="barcode" value={v["barcode"]} />}
      {v["twinOk"] && <input type="hidden" name="twinOk" value={v["twinOk"]} />}
      {/* A new brand's format is in its food's unit. */}
      {productOf && <input type="hidden" name="unit" value={unit} />}
      <section className="k-section g3" aria-label="Nome">
        <h2>
          <span className="k-hicon">
            <Glyph of={{ section: "identity" }} size="m" />
          </span>
          {productOf ? "Marca" : "Nome e codici"}
        </h2>
        <Field
          name="name"
          label={productOf ? "Marca" : "Nome"}
          type="text"
          required
          {...(productOf ? { placeholder: "per esempio: Lidl" } : {})}
          defaultValue={v["name"] ?? ""}
          error={e["name"]}
        />
        {isNew && !productOf && (
          <Field
            name="unit"
            label="Si misura in"
            type="choice"
            required
            defaultValue={v["unit"] ?? "g"}
            options={[
              { value: "g", label: "grammi" },
              { value: "ml", label: "millilitri" },
            ]}
          />
        )}
        {isNew && (
          <>
            {!productOf && (
              <Field
                name="brand"
                label="Marca"
                type="text"
                placeholder="facoltativa, per esempio: Lidl"
                help="Diventa una marca di questo ingrediente: altre marche si aggiungono dalla sua pagina."
                defaultValue={v["brand"] ?? ""}
                error={e["brand"]}
              />
            )}
            <Field
              name="packageSize"
              label="Confezione"
              type="stepper"
              unit={v["unit"] ?? "g"}
              step={50}
              placeholder="–"
              defaultValue={v["packageSize"] ?? ""}
              error={e["packageSize"]}
            />
          </>
        )}
      </section>
      <section className="k-section g3" aria-label="Valori">
        <h2>
          <span className="k-hicon">
            <Glyph of={{ section: "values" }} size="m" />
          </span>
          {isNew && !productOf ? "Per 100 g o ml" : "Per 100 " + unit}
        </h2>
        <p className="k-help">
          {productOf
            ? "Dall’etichetta, solo quelli diversi: i vuoti restano quelli dell’ingrediente."
            : isNew
              ? "Dall’etichetta; quello che non sai lascialo vuoto."
              : "I pasti già registrati tengono i valori di allora; un valore cambiato qui diventa «modificato»."}
        </p>
        <div className="k-grid">
          {FOOD_FIELDS.filter(([f]) => f !== "nova").map(([f, words, u]) => (
            <Field
              key={f}
              name={f}
              label={words}
              type="stepper"
              unit={u}
              step={STEP[f] ?? 1}
              placeholder="–"
              defaultValue={v[f] ?? ""}
              error={e[f]}
            />
          ))}
        </div>
        <Field
          name="nova"
          label="NOVA (quanto è trasformato)"
          type="choice"
          defaultValue={v["nova"] ?? ""}
          options={["1", "2", "3", "4"].map((n) => ({ value: n, label: n }))}
          help="1 non trasformato · 4 ultra-trasformato. Mostrato, non contato nel voto."
          error={e["nova"]}
        />
        {/* What else Open Food Facts gave (FOOD-48): kept, each one editable. */}
        {extras.length > 0 && (
          <details className="k-fold" open>
            <summary>Altri valori da Open Food Facts · {extras.length}</summary>
            <div className="k-grid">
              {extras.map((k) => (
                <Field
                  key={k}
                  name={"x." + k}
                  label={OFF_EXTRAS[k][3]}
                  type="stepper"
                  unit={OFF_EXTRAS[k][2]}
                  step={1}
                  placeholder="–"
                  defaultValue={v["x." + k] ?? ""}
                  error={e["x." + k]}
                />
              ))}
            </div>
          </details>
        )}
        {e["form"] && (
          <p className="k-help" role="alert">
            {e["form"]}
          </p>
        )}
      </section>
      <div className="k-pagefoot">
        <a className="k-btn secondary" href={backHref}>
          Annulla
        </a>
        <button type="submit" className="k-btn primary" aria-busy={pending}>
          Salva
        </button>
      </div>
    </form>
  );
}
