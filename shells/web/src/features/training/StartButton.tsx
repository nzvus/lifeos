"use client";
/**
 * «Inizia» (TR-07): the routine's one primary — a session starts from it, then gym mode. Not
 * started, it says so beside it.
 */
import { FormError, useTapSave } from "@lifeos/kit";

export function StartButton({
  label,
  start,
}: {
  label: string;
  start: () => Promise<void>;
}) {
  const { busy, refused, save } = useTapSave();
  return (
    <>
      <button
        type="button"
        className="k-btn primary"
        disabled={busy}
        aria-busy={busy || undefined}
        onClick={() => save(start)}
      >
        {label}
      </button>
      <FormError text={refused} />
    </>
  );
}
