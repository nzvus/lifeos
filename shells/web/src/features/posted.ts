"use client";
/**
 * features/posted.ts — a form saved by a server action, the same for every form (PRD-53): the
 * action answers the errors in words and what was typed, and the form is drawn again from them. A
 * save whose answer never came (no network, the server down) is answered here, the same way.
 */
import { useActionState, useRef } from "react";
import { MADE, stored } from "@lifeos/kit";
import { formOf, OPENED, openedOf } from "./typed-over";

export type Posted<V = string> = {
  /** Form name → the error in words. */
  errors: Record<string, string>;
  /** Form name → what was typed, to draw the form again. */
  values: Record<string, V>;
  /** Bumped on each answer: the form's `key`, so it is drawn again from `values`. */
  n: number;
};

export type PostAction<V = string> = (
  prev: Posted<V>,
  data: FormData,
) => Promise<Posted<V>>;

/** The form's state after a save with no answer: why, in words, and all that was typed. */
export function lostPost(
  prev: Pick<Posted<unknown>, "values" | "n">,
  data: FormData,
  why: string,
): Posted {
  return {
    errors: { form: why },
    values: { ...formOf(data), [OPENED]: openedOf(prev) },
    n: prev.n + 1,
  };
}

/** The same for a form that holds what is typed itself: it is not drawn again, only says why. */
export const lostHere = <S extends object>(prev: S, _: FormData, why: string) => ({
  ...prev,
  errors: { form: why },
});

/**
 * React's `useActionState`, with `lost` for the state when the save had no answer. Each save
 * carries the one id of what the form makes (`MADE`).
 */
export function useSaved<S>(
  action: (prev: S, data: FormData) => Promise<S>,
  first: S,
  lost: (prev: S, data: FormData, why: string) => S,
) {
  const made = useRef("");
  return useActionState<S, FormData>(async (prev, data) => {
    data.set(MADE, (made.current ||= crypto.randomUUID()));
    let next = prev as S;
    await stored(
      async () => {
        next = await action(prev as S, data);
      },
      (why) => {
        next = lost(prev as S, data, why);
      },
    );
    return next as Awaited<S>;
  }, first as Awaited<S>);
}

export function usePosted<V>(action: PostAction<V>, initial: Record<string, V>) {
  const first: Posted<V> = { errors: {}, values: initial, n: 0 };
  const [state, submit, pending] = useSaved(
    action,
    first,
    // a form posts text, whatever its first values were: the server answers it so too
    (prev, data, why) => lostPost(prev, data, why) as Posted<V>,
  );
  return { v: state.values, e: state.errors, n: state.n, submit, pending };
}
