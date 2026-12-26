"use client";
/**
 * «Registra» on a meal saved's page: one tap logs it now by the one verb, then Today says it
 * with «Annulla» (PAT-60, Q-178 (a)); the button waits while it goes (PAT-71). Not stored, it says
 * so beside it.
 */
import { FormError, useTapSave } from "@lifeos/kit";
import { logRecipeNow } from "./recipe-actions";

export function LogRecipe({ id, label }: { id: string; label: string }) {
  const { busy, refused, save } = useTapSave();
  return (
    <>
      <button
        type="button"
        className="k-btn primary"
        disabled={busy}
        aria-busy={busy}
        onClick={() => save((made) => logRecipeNow(id, made))}
      >
        {label}
      </button>
      <FormError text={refused} />
    </>
  );
}
