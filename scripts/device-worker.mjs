/**
 * scripts/device-worker.mjs — the device's worker built apart from the pages (Q-595 (a); DT-60,
 * ADR-0070; change 2026-12-18-acqua-local, slice 7). Turbopack's scope hoisting breaks PGlite
 * («m.instantiateWasm is not a function»), so esbuild packs the web shell's
 * `oggi/device-worker.ts` (`packages/app`'s worker with Oggi's loader, W-237 A1) and the pages carry only the switch (`start.ts`). Run before every `next dev` and `next build`
 * (the `dev` and `build` scripts, here and in shells/web: Vercel runs the latter).
 *
 * Out, in `shells/web/public/device/` (never committed, rebuilt each time), all served
 * `immutable` (next.config's headers()), so a name is never reused for other bytes:
 *   e-<hash>/  the engine's three files, named by their bytes: a deploy that changes only our code
 *              keeps them on the phone, an open pulls 0 B (proposal «Decided by Claude» 6);
 *   w/         the worker and its chunks, each named by its bytes (the engine's folder is in them).
 * The worker's address goes to the pages through `.device-worker.json` (next.config's `env`).
 */
import { createHash } from "node:crypto";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const OUT = at("shells/web/public/device");
const ENGINE = at("node_modules/@electric-sql/pglite/dist");
const FILES = ["pglite.wasm", "pglite.data", "initdb.wasm"];

rmSync(OUT, { recursive: true, force: true });

const sum = createHash("sha256");
for (const f of FILES) sum.update(readFileSync(`${ENGINE}/${f}`));
const engine = `e-${sum.digest("hex").slice(0, 12)}`;
mkdirSync(`${OUT}/${engine}`, { recursive: true });
for (const f of FILES) copyFileSync(`${ENGINE}/${f}`, `${OUT}/${engine}/${f}`);

/**
 * The shell's and the kit's own files, found by their exact name: esbuild matches a file's name
 * whatever its case and tries `.tsx` first, so `./glyph` read `Glyph.tsx`. Said free of side
 * effects, so of the kit's index only what the loader calls is packed (its pure files, no React).
 */
const shell = {
  name: "shell-files",
  setup(b) {
    b.onResolve({ filter: /^(\.|@\/|@lifeos\/kit$)/ }, (a) => {
      if (a.resolveDir.includes("node_modules")) return;
      const base = a.path.startsWith("@/")
        ? at("shells/web/src/" + a.path.slice(2))
        : a.path === "@lifeos/kit"
          ? at("packages/kit/src/index")
          : resolve(a.resolveDir, a.path);
      const path = [base, base + ".ts", base + ".tsx", base + "/index.ts"].find(
        (f) => /\.\w+$/.test(f) && existsSync(f),
      );
      const pure =
        path &&
        !path.startsWith(at("packages/core")) &&
        !path.startsWith(at("packages/app"));
      if (path) return pure ? { path, sideEffects: false } : { path };
    });
  },
};

const t0 = Date.now();
const out = await build({
  // from the root, whatever the caller's folder (Vercel builds in shells/web): the same names
  absWorkingDir: at(""),
  entryPoints: [at("shells/web/src/app/(app)/oggi/device-worker.ts")],
  bundle: true,
  splitting: true,
  format: "esm",
  platform: "browser",
  minify: true,
  outdir: `${OUT}/w`,
  entryNames: "[name]-[hash]",
  chunkNames: "[name]-[hash]",
  alias: {
    "@lifeos/core": at("packages/core/src"),
    "@lifeos/app": at("packages/app/src"),
  },
  plugins: [shell],
  // PGlite's and Drizzle's Node branches, never taken in a browser
  external: [
    "fs",
    "fs/promises",
    "module",
    "stream",
    "stream/promises",
    "zlib",
    "path",
    "url",
    "crypto",
    "node:*",
  ],
  define: { DEVICE_ENGINE: JSON.stringify(`/device/${engine}/`) },
  metafile: true,
  logLevel: "warning",
});

const [entry] = Object.entries(out.metafile.outputs).filter(([, o]) => o.entryPoint);
const worker = "/" + relative(at("shells/web/public"), at(entry[0]));
writeFileSync(at("shells/web/.device-worker.json"), JSON.stringify({ worker }) + "\n");
const bytes = Object.values(out.metafile.outputs).reduce((a, o) => a + o.bytes, 0);
console.log(
  `device worker: ${worker} (${bytes} B of code, ${Date.now() - t0} ms), engine /device/${engine}/`,
);
