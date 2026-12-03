"use client";
/**
 * ChoiceList (PAT-111; his 3 Dec «nello stile dell'app, non renderizzati a caso con librerie
 * standard», VIS-85's drop-down kept): the kit's own drop-down. Opened in place right under its
 * field, a column of the app's tiles — the current one marked, 10 then «+10» (PAT-40), the search
 * at the head when there are more than 10 (the one matcher, PAT-41). A tap saves (the caller's
 * toast, PAT-13) and shuts it; a refusal stays under it; Esc or a tap outside shuts it unchanged.
 * Replaces, as callers move onto it, every `<select>` (FactRow's `ChoiceHold`, `Field`,
 * `Recurrence`, `LinePicks`, the forms). The kit knows no type (PAT-81).
 */
import { useEffect, useRef, useState } from "react";
import { collect } from "./collection";
import type { FieldOption } from "./Field";
import { List } from "./List";
import { WORDS } from "./words";

/** Past this many options, a search at the head (PAT-111). */
export const CHOICE_SEARCH_FROM = 10;

/** The options shown: the «none» first, then those the search matches, in the caller's order. Pure. */
export function choiceRows(
  options: readonly FieldOption[],
  query: string,
  none?: string,
): FieldOption[] {
  const all = [
    ...(none !== undefined ? [{ value: "", label: none }] : []),
    ...options,
  ].map((o, i) => ({ id: o.value, name: o.label, uses: -i, o }));
  // the caller's order kept («use» counts down the index); typed, the best match first
  return collect(all, { query, sort: "use" }).map((r) => r.o);
}

export function ChoiceList({
  label,
  value,
  options,
  none,
  save,
  onShut,
}: {
  /** What is chosen («Marca»), for screen readers and the search. */
  label: string;
  value: string;
  options: readonly FieldOption[];
  /** A choice that may be not set: its word, first. */
  none?: string;
  /** A pick: a refusal to show, null when saved. */
  save: (value: string) => Promise<string | null>;
  /** Shut: after a pick, on Esc, on a tap outside. */
  onShut: () => void;
}) {
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  // a tap outside shuts it unchanged
  useEffect(() => {
    const out = (e: PointerEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) onShut();
    };
    document.addEventListener("pointerdown", out);
    return () => document.removeEventListener("pointerdown", out);
  }, [onShut]);
  const pick = async (v: string) => {
    if (busy) return;
    if (v === value) return onShut();
    setBusy(true);
    const refused = await save(v);
    setBusy(false);
    setError(refused);
    if (!refused) onShut();
  };
  const rows = choiceRows(options, query, none);
  return (
    <div
      ref={box}
      className="k-stack g1 k-choicelist"
      role="group"
      aria-label={label}
      onKeyDown={(e) => e.key === "Escape" && onShut()}
    >
      {options.length > CHOICE_SEARCH_FROM && (
        <div className="k-listhead">
          <div className="k-hrow">
            <input
              className="k-kinnew"
              type="search"
              value={query}
              placeholder={WORDS.choiceSearch(label)}
              aria-label={WORDS.choiceSearch(label)}
              autoComplete="off"
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      )}
      <List key={query} label={label} gap={1}>
        {rows.map((o) => {
          const on = o.value === value;
          return (
            <button
              key={o.value}
              type="button"
              className={"k-chip k-hchip k-choiceopt" + (on ? " on" : "")}
              aria-pressed={on}
              disabled={busy}
              onClick={() => void pick(o.value)}
            >
              {o.label}
              {o.sub && <span className="k-choicesub">{o.sub}</span>}
            </button>
          );
        })}
      </List>
      {error && (
        <p className="k-kinerr" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
