"use client";
/**
 * The forms only `…/nuovo` and `…/componi` draw, each a script of its own (W-237), as the Library's
 * lists are (`own-shelves.tsx`): an object's page and the Elenco, which name the same registry, never
 * load them. The server draws a form all the same; with no `Suspense` here, a move to it keeps the
 * page he is on till the script is in (PAT-71).
 * The pasto's old `Composer` has no door here: its box replaces it (W-42, `scripts/replaced.json`).
 */
import { lazy, type ComponentType } from "react";

/** A plain component: a `lazy` handed to the server's page as it is, React refuses. */
function own<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Form = lazy(() =>
    load().then((form) => ({ default: form as ComponentType<object> })),
  );
  return function OwnForm(p: P) {
    return <Form {...p} />;
  };
}

export const BarcodeBox = own(() =>
  import("@/features/library/BarcodeBox").then((m) => m.BarcodeBox),
);
export const BlockComposer = own(() =>
  import("@/features/plan/BlockComposer").then((m) => m.BlockComposer),
);
export const CycleComposer = own(() =>
  import("@/features/plan/CycleComposer").then((m) => m.CycleComposer),
);
export const FoodForm = own(() =>
  import("@/features/library/FoodForm").then((m) => m.FoodForm),
);
export const NewObjectForm = own(() =>
  import("@/features/objects/NewObjectForm").then((m) => m.NewObjectForm),
);
export const RoutineComposer = own(() =>
  import("@/features/training/RoutineComposer").then((m) => m.RoutineComposer),
);
export const TrackerForm = own(() =>
  import("@/features/account/TrackerForm").then((m) => m.TrackerForm),
);
