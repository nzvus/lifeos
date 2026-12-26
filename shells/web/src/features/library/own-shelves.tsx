"use client";
/**
 * The lists only one view of the Library shows (schede, percorsi), each a script of its own
 * (W-237): the foods' and the exercises' lists never load them. The server draws the rows all the
 * same; with no `Suspense` here, a move to the view keeps the last one till the script is in, so
 * nothing empty is ever seen (PAT-71). Each a plain component: a `lazy` handed to the server's page
 * as it is would be a lazy in a lazy, which React refuses.
 */
import { lazy, type ComponentProps } from "react";

const Routines = lazy(() =>
  import("./RoutineShelf").then((m) => ({ default: m.RoutineShelf })),
);
const Routes = lazy(() =>
  import("./RouteShelf").then((m) => ({ default: m.RouteShelf })),
);

export function RoutineShelf(p: ComponentProps<typeof Routines>) {
  return <Routines {...p} />;
}

export function RouteShelf(p: ComponentProps<typeof Routes>) {
  return <Routes {...p} />;
}
