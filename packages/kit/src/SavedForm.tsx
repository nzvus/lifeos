"use client";
/**
 * A save by a tap or by a plain form: gone while it runs, and not stored it says why, in words
 * (PAT-72, `stored`). The form is never emptied by its own save: what was typed stays to be sent
 * again, where React's own form action puts every field back.
 */
import { useRef, useState, useTransition, type ReactNode } from "react";
import { FormError } from "./Field";
import { storedOnce } from "./saving";

/**
 * `save(run)` starts one, given the id of what it may make (`storedOnce`); `busy` while it goes;
 * `refused`: why the last one was not stored.
 */
export function useTapSave() {
  const [busy, start] = useTransition();
  const [refused, setRefused] = useState("");
  const made = useRef("");
  const save = (run: (made: string) => unknown) =>
    start(async () => {
      if (await storedOnce(made, run, setRefused)) setRefused("");
    });
  return { busy, refused, save };
}

export function SavedForm({
  send,
  className,
  children,
}: {
  /** Given the form and the id of what it may make (`storedOnce`). */
  send: (data: FormData, made?: string) => void | Promise<void>;
  className?: string;
  children: ReactNode;
}) {
  const { refused, save } = useTapSave();
  return (
    <>
      <form
        // sent by the browser itself while the page's code is still on its way
        action={send}
        className={className}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          save((made) => send(data, made));
        }}
      >
        {children}
      </form>
      <FormError text={refused} />
    </>
  );
}
