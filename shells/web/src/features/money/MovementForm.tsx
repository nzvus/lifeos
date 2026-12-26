"use client";
/**
 * «Spesa» (V-11; ⊕ → Shopping): how much, out or in, its category (grouped as
 * the categories are), where, what, the day and the time. The server action
 * checks it (core/money) and writes the movement with its entry.
 */
import { Field, PageHeader, FormError } from "@lifeos/kit";
import { usePosted, type PostAction, type Posted } from "../posted";

export type MovementState = Posted;
export type CategoryOption = { id: string; name: string; group: string; kind: string };

export function MovementForm({
  categories,
  initial,
  backHref,
  backLabel = "Oggi",
  action,
  remove,
}: {
  categories: CategoryOption[];
  backLabel?: string;
  /** An existing movement: «Elimina» (to the trash). */
  remove?: () => Promise<void>;
  initial: Record<string, string>;
  backHref: string;
  action: PostAction;
}) {
  // «Elimina» is the form's too: one that has no answer is said, and what was typed stays
  const save: PostAction = async (prev, data) => {
    if (!remove || !data.has("remove")) return action(prev, data);
    await remove();
    return prev;
  };
  const { v, e, n, submit, pending } = usePosted(save, initial);
  const groups = [...new Set(categories.map((c) => c.group))];
  return (
    <form key={n} action={submit} className="k-page">
      <PageHeader
        title="Spesa"
        context="un’uscita o un’entrata"
        back={{ label: backLabel, href: backHref }}
        of={{ fam: "money" }}
      />
      <input type="hidden" name="day" value={v["day"] ?? ""} />
      <section className="k-section g3" aria-label="Quanto">
        <Field
          name="direction"
          label="Che cosa"
          type="choice"
          required
          defaultValue={v["direction"] ?? "out"}
          options={[
            { value: "out", label: "Spesa" },
            { value: "in", label: "Entrata" },
          ]}
        />
        <Field
          name="amount"
          label="Quanto"
          type="text"
          unit="€"
          required
          placeholder="per esempio 12,50"
          defaultValue={v["amount"] ?? ""}
          error={e["amount"]}
        />
        <div className="k-field">
          <label className="k-label" htmlFor="f-category">
            Categoria
          </label>
          <select
            id="f-category"
            name="category"
            className="k-select"
            defaultValue={v["category"] ?? ""}
          >
            <option value="">nessuna</option>
            {groups.map((g) => (
              <optgroup key={g} label={g}>
                {categories
                  .filter((c) => c.group === g)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </div>
        <Field
          name="shop"
          label="Dove"
          type="text"
          placeholder="il negozio, facoltativo"
          defaultValue={v["shop"] ?? ""}
          error={e["shop"]}
        />
        <Field
          name="note"
          label="Cosa"
          type="text"
          placeholder="per esempio: cena al ristorante indiano"
          defaultValue={v["note"] ?? ""}
          error={e["note"]}
        />
        <Field
          name="method"
          label="Come"
          type="choice"
          defaultValue={v["method"] ?? "card"}
          options={[
            { value: "card", label: "Carta" },
            { value: "cash", label: "Contanti" },
          ]}
        />
        <Field
          name="start"
          label="Ora"
          type="time"
          defaultValue={v["start"] ?? ""}
          error={e["start"]}
        />
        <FormError text={e["form"]} />
        {remove && (
          <button
            type="submit"
            name="remove"
            value="yes"
            className="k-btn secondary danger"
          >
            Elimina
          </button>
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
