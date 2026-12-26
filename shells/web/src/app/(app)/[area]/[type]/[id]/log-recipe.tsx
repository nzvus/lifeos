"use client";
/**
 * «Registra» on a meal saved's page: one tap logs it now by the one verb, then Today says it
 * with «Annulla» (PAT-60, Q-178 (a)); the button waits while it goes (PAT-71). Not stored, it says
 * so beside it.
 */
import { useRef, useState, useTransition } from "react";
import { FormError, stored } from "@lifeos/kit";
import { logRecipeNow } from "./recipe-actions";

export function LogRecipe({ id, label }: { id: string; label: string }) {
  const [busy, start] = useTransition();
  const [refused, setRefused] = useState("");
  // the entry's id: tapped again after an answer that never came, the meal is stored once
  const made = useRef("");
  const log = async () => {
    made.current ||= crypto.randomUUID();
    await stored(() => logRecipeNow(id, made.current), setRefused);
  };
  return (
    <>
      <button
        type="button"
        className="k-btn primary"
        disabled={busy}
        aria-busy={busy}
        onClick={() => start(log)}
      >
        {label}
      </button>
      <FormError text={refused} />
    </>
  );
}
