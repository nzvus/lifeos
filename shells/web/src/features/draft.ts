"use client";
/**
 * What is typed in a form and not saved yet, kept by this tab (W-279 (7), PAT-13): «back», a link
 * or the phone loading the page again left it with no word. It stands again when the form does,
 * and goes with the tab. Text alone, one a name; "" for none. The store blocked: kept by the page.
 */
import { useSyncExternalStore } from "react";

const PREFIX = "lifeos.draft.";
const here = new Map<string, string>();
const ears = new Set<() => void>();

/** As it stands now; `useDraft` in what is drawn. */
export const draftNow = (name: string): string => {
  try {
    return sessionStorage.getItem(PREFIX + name) ?? "";
  } catch {
    return here.get(name) ?? "";
  }
};

export function keepDraft(name: string, text: string): void {
  try {
    if (text) sessionStorage.setItem(PREFIX + name, text);
    else sessionStorage.removeItem(PREFIX + name);
  } catch {
    if (text) here.set(name, text);
    else here.delete(name);
  }
  ears.forEach((ear) => ear());
}

/** Somebody signed in: what stood here may be another's. */
export function forgetDrafts(): void {
  here.clear();
  try {
    for (const k of Object.keys(sessionStorage))
      if (k.startsWith(PREFIX)) sessionStorage.removeItem(k);
  } catch {
    // blocked: nothing stands there
  }
}

const listen = (ear: () => void) => {
  ears.add(ear);
  return () => void ears.delete(ear);
};
/** The draft of that name as it stands; none while the server draws. */
export const useDraft = (name: string): string =>
  useSyncExternalStore(
    listen,
    () => draftNow(name),
    () => "",
  );
