"use client";
/**
 * An Elenco's list from held lists (DT-62, change 2026-12-13-send-changed task 4): a save on one
 * cibo or esercizio refreshes the page, and the list came back whole; now only the rows that
 * changed. `Library` itself is untouched.
 */
import { useMemo } from "react";
import { useHeld, type Held } from "@lifeos/kit";
import { Library } from "./Library";

type LibraryProps = Parameters<typeof Library>[0];
type Row = LibraryProps["foods"][number];

export function HeldLibrary({
  foods,
  meals,
  exercises,
  ...rest
}: Omit<LibraryProps, "foods" | "meals" | "exercises"> & {
  foods: Held<Row>;
  meals: Held<Row>;
  exercises: Held<Row>;
}) {
  const f = useHeld(foods);
  const m = useHeld(meals);
  const e = useHeld(exercises);
  const lists = useMemo(
    () => ({ foods: [...f], meals: [...m], exercises: [...e] }),
    [f, m, e],
  );
  return <Library {...rest} {...lists} />;
}
