"use client";
/**
 * FactRow (PAT-30, PAT-13; his §217–§218: «quando selezioni una nuova marca, poi devi poter
 * modificare i suoi dati, e per farlo devi mostrarli»): a thing's other values as one sideways row
 * of tiles in its box — its name small above, its value — each one he can change edited where it
 * is (`MisuraNumber`). The kit knows no type (PAT-81): labels, values and saves from the caller.
 */
import { MisuraNumber } from "./MisuraNumber";

export type Fact = {
  key: string;
  label: string;
  /** As shown («6,8 g», «2,90 €/kg», «—» when unknown). */
  shown: string;
  /** Changed in place: its number and its save (a refusal, or null). */
  edit?: { value: number; save: (value: number) => Promise<string | null> };
  /** It does not sit with the others: outlined «da controllare» (FD-08); the reason is the caller's tile. */
  doubt?: boolean;
};

export function FactRow({ facts, label }: { facts: readonly Fact[]; label: string }) {
  if (facts.length === 0) return null;
  return (
    <div className="k-hrow k-kinrow k-facts" role="group" aria-label={label}>
      {facts.map((f) => (
        <span key={f.key} className={"k-fact" + (f.doubt ? " doubt" : "")}>
          <span className="k-factlabel">{f.label}</span>
          {f.edit ? (
            <MisuraNumber
              value={f.edit.value}
              shown={<span className="k-factv">{f.shown}</span>}
              label={f.label}
              save={f.edit.save}
            />
          ) : (
            <span className="k-factv">{f.shown}</span>
          )}
        </span>
      ))}
    </div>
  );
}
