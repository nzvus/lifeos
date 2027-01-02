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
 *   z-<hash>/  the barcode reader's own file, from the package installed, so its version is the
 *              reader's (it came from jsDelivr; W-237 A2);
 *   w/         the worker and its chunks, each named by its bytes (the engine's folder is in them).
 * The worker's address, the reader's and the list of them all go to the pages through
 * `.device-worker.json` (next.config's `env`); the list is what the service worker keeps (`sw.js`).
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
import { createRequire } from "node:module";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";

const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const OUT = at("shells/web/public/device");
const ENGINE = at("node_modules/@electric-sql/pglite/dist");
const FILES = ["pglite.wasm", "pglite.data", "initdb.wasm"];

// the copy the reader itself resolves: `zxing-wasm` is `barcode-detector`'s own dependency
const ZXING = dirname(
  createRequire(
    createRequire(at("shells/web/package.json")).resolve("barcode-detector/ponyfill"),
  ).resolve("zxing-wasm/reader/zxing_reader.wasm"),
);

rmSync(OUT, { recursive: true, force: true });

/** Files copied as they are, into a folder named by their bytes. */
function byBytes(letter, from, files) {
  const sum = createHash("sha256");
  for (const f of files) sum.update(readFileSync(`${from}/${f}`));
  const folder = `${letter}-${sum.digest("hex").slice(0, 12)}`;
  mkdirSync(`${OUT}/${folder}`, { recursive: true });
  for (const f of files) copyFileSync(`${from}/${f}`, `${OUT}/${folder}/${f}`);
  return folder;
}
const engine = byBytes("e", ENGINE, FILES);
const barcode = `/device/${byBytes("z", ZXING, ["zxing_reader.wasm"])}/zxing_reader.wasm`;

/**
 * The shell's and the kit's own files, found by their exact name: esbuild matches a file's name
 * whatever its case and tries `.tsx` first, so `./glyph` read `Glyph.tsx`. Said free of side
 * effects, so of the kit's index only what the loader calls is packed (its pure files, no React).
 */
const shell = {
  name: "shell-files",
  setup(b) {
    // the drawing presses nothing: no router
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({
      path: at("scripts/device-router.mjs"),
    }));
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
/** The day drawn ahead (`oggi/day-html.tsx`), in a file of its own: a start never reads it. */
const shared = {
  // from the root, whatever the caller's folder (Vercel builds in shells/web): the same names
  absWorkingDir: at(""),
  bundle: true,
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
  metafile: true,
  logLevel: "warning",
};
const drawn = await build({
  ...shared,
  entryPoints: [at("shells/web/src/app/(app)/oggi/day-html.tsx")],
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"', "process.env": "{}" },
});
const address = (f) => "/" + relative(at("shells/web/public"), at(f));
const drawing = Object.keys(drawn.metafile.outputs)[0];
const out = await build({
  ...shared,
  entryPoints: [at("shells/web/src/app/(app)/oggi/device-worker.ts")],
  splitting: true,
  external: [...shared.external, "/device/*"],
  define: {
    DEVICE_ENGINE: JSON.stringify(`/device/${engine}/`),
    DEVICE_DRAWING: JSON.stringify(address(drawing)),
  },
});

// a piece loaded late is an entry too, by its own file
const entry = Object.entries(out.metafile.outputs).find(([, o]) =>
  o.entryPoint?.endsWith("/device-worker.ts"),
);
const worker = address(entry[0]);
const files = [
  ...Object.keys(out.metafile.outputs).map(address),
  address(drawing),
  ...FILES.map((f) => `/device/${engine}/${f}`),
  barcode,
];
writeFileSync(
  at("shells/web/.device-worker.json"),
  JSON.stringify({ worker, barcode, files }) + "\n",
);
const bytes = Object.values(out.metafile.outputs).reduce((a, o) => a + o.bytes, 0);
console.log(
  `device worker: ${worker} (${bytes} B of code, ${Date.now() - t0} ms), engine /device/${engine}/`,
);
