"use client";
/**
 * «Registra» on a pasto salvato's page: one tap logs it now by the one verb, then Oggi says it
 * with «Annulla» (PAT-60, Q-178 (a)); the button waits while it goes (PAT-71).
 */
import { useTransition } from "react";
import { logRecipeNow } from "./recipe-actions";

export function LogRecipe({ id, label }: { id: string; label: string }) {
  const [busy, start] = useTransition();
  return (
    <button
      type="button"
      className="k-btn primary"
      disabled={busy}
      aria-busy={busy}
      onClick={() => start(() => logRecipeNow(id))}
    >
      {label}
    </button>
  );
}
