/**
 * next.config.ts — lifeos's web shell (shells/web). Kept short, each option with its reason.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";

// The repository's root: the workspace (packages/core, packages/kit) and `.env.local` live
// there, not in this folder.
const ROOT = fileURLToPath(new URL("../..", import.meta.url));
// Next reads `.env*` from its own folder only; the local secrets stay at the root (setup.md §3).
// Forced: @next/env keeps its first load (Next's own, of this folder) and would return it unread
// (13 Dec: `next start` had no secret; `next build` needs none, so only the replay showed it).
// On Vercel there is no .env file: the reload keeps the process's own environment.
loadEnvConfig(ROOT, process.env.NODE_ENV !== "production", undefined, true);

// The device's worker, built apart by `scripts/device-worker.mjs` before `next dev` and `next
// build` (Q-595 (a)): its address, given to `start.ts`; none (a bare `next build`) = no worker.
// With it the barcode reader's file and the list of all the device's files (`locale/page.tsx`).
type Device = { worker: string; barcode: string; files: string[] };
function deviceFiles(): Device {
  try {
    const file = new URL(".device-worker.json", import.meta.url);
    return JSON.parse(readFileSync(file, "utf8")) as Device;
  } catch {
    return { worker: "", barcode: "", files: [] };
  }
}
const device = deviceFiles();

const config: NextConfig = {
  env: {
    LIFEOS_DEVICE_WORKER: device.worker,
    LIFEOS_BARCODE_WASM: device.barcode,
    LIFEOS_DEVICE_FILES: device.files.join(" "),
  },
  // Postgres drivers stay plain Node modules: pg's optional native bindings,
  // and PGlite's WASM and data files, which a bundle would break.
  serverExternalPackages: ["pg", "@electric-sql/pglite"],
  // The kit is TypeScript source in the workspace (packages/kit): Next compiles it.
  transpilePackages: ["@lifeos/kit"],
  // core and the kit sit outside this folder: Turbopack compiles them and the tracer ships
  // their files only when the root is the repository's.
  turbopack: { root: ROOT },
  outputFileTracingRoot: ROOT,
  // `next dev` would otherwise write its own agent block into CLAUDE.md.
  agentRules: false,
  // The dev badge sits on the NavBar's first place on a phone: off.
  devIndicators: false,
  // The device's files are named by their bytes (`scripts/device-worker.mjs`): kept for good,
  // so an open on the phone pulls 0 B of the engine (proposal «Decided by Claude» 6).
  async headers() {
    return [
      {
        source: "/device/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  // Map D (ADR-0059): the old places are Today's tabs now; links and bookmarks keep working.
  async redirects() {
    return [
      { source: "/piano", destination: "/oggi/piano", permanent: false },
      { source: "/andamento", destination: "/oggi/andamento", permanent: false },
      { source: "/libreria", destination: "/oggi/elenco", permanent: false },
      // Map D slice 2 (architecture.md §10): Progress's pages in their place; a tracker by
      // its area is `app/(app)/andamento/[tracker]` (it needs the kind's domain).
      ...["obiettivi", "qualita", "come-valutiamo"].map((p) => ({
        source: `/andamento/${p}/:rest*`,
        destination: `/oggi/andamento/${p}/:rest*`,
        permanent: false,
      })),
      {
        source: "/andamento/legami",
        destination: "/mente/andamento/legami",
        permanent: false,
      },
      { source: "/andamento/soldi", destination: "/soldi/andamento", permanent: false },
      // Change 2026-11-06-tracker: his trackers are a section of Today · Library.
      { source: "/profilo/tipi", destination: "/oggi/elenco#tracker", permanent: false },
      {
        source: "/impostazioni/tipi",
        destination: "/oggi/elenco#tracker",
        permanent: false,
      },
      { source: "/impostazioni", destination: "/profilo", permanent: false },
      {
        source: "/impostazioni/:rest+",
        destination: "/profilo/:rest+",
        permanent: false,
      },
      // Map D slice 3: each object under its area.
      ...[
        ["/libreria/cibo", "/cibo/cibo"],
        ["/libreria/pasto", "/cibo/pasto"],
        ["/libreria/esercizio", "/corpo/esercizio"],
        ["/libreria/tragitto", "/corpo/tragitto"],
        ["/piano/ciclo", "/corpo/ciclo"],
        ["/piano/abitudine", "/mente/abitudine"],
        ["/piano/modello", "/oggi/giornata"],
      ].map(([from, to]) => ({
        source: from + "/:rest+",
        destination: to + "/:rest+",
        permanent: false,
      })),
      { source: "/palestra/:id", destination: "/corpo/sessione/:id", permanent: false },
      {
        source: "/libreria/dispensa",
        destination: "/cibo/elenco?vista=dispensa",
        permanent: false,
      },
      {
        source: "/libreria/tragitto",
        destination: "/corpo/elenco?vista=tragitti",
        permanent: false,
      },
    ];
  },
};

export default config;
