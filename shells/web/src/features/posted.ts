"use client";
/**
 * features/posted.ts — a form saved by a server action, the same for every form (PRD-53): the
 * action answers the errors in words and what was typed, and the form is drawn again from them.
 */
import { useActionState } from "react";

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

export function usePosted<V>(action: PostAction<V>, initial: Record<string, V>) {
  const first: Posted<V> = { errors: {}, values: initial, n: 0 };
  const [state, submit, pending] = useActionState(action, first);
  return { v: state.values, e: state.errors, n: state.n, submit, pending };
}
