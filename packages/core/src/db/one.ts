/**
 * core/db/one.ts — one a process, never one a bundle (W-250). Next loads this folder once for
 * its pages and once for its routes, and a module's own `const` is then two; the database is
 * one (`app/_server/runtime.ts` keeps it on globalThis). So what is known of a database — whose
 * reads are kept, what a computation read — is kept there too: a page finds the handle a route
 * opened. All of it or none: a kept value whose reads went to the other bundle's `seen` would
 * have no reads, and never be computed again.
 */
export function onePerProcess<T>(name: string, make: () => T): T {
  const all = globalThis as unknown as Record<symbol, T | undefined>;
  return (all[Symbol.for("lifeos." + name)] ??= make());
}
