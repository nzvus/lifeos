// The pages' weight as CI will read it, from a build made on this computer: the push guard's
// (scripts/hooks/guard.py `weight_check`). The files are the same to the byte, but Arch's zlib
// packs them 0.22 to 0.26 % smaller than CI's Node: 9812f036 passed here at 383.2 KB of 384 and
// was red there at 384.1. Measured on 35 pages of two commits, 26 Dec: right within 0.1 KB.
//
//   npm run build && node scripts/push-weight.mjs
import { fileURLToPath } from "node:url";
import { checked, MOST, tooHeavy, weigh } from "./client-weight.mjs";

const CI = 1.0024;

/** The pages CI would refuse, each with CI's weight. */
export const over = (pages) =>
  tooHeavy(pages.map((p) => ({ ...p, packed: p.packed * CI })));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pages = weigh(process.argv[2] ?? "shells/web/.next");
  if (!pages.length) throw new Error("no page found: build the app first");
  const heavy = over(pages);
  for (const p of heavy)
    console.error(
      `${p.page}: about ${p.packed.toFixed(2)} KB packed in CI, at most ${MOST.find(([is]) => is.test(p.page))[1]}`,
    );
  const zod = checked(pages);
  if (zod) console.error(zod);
  if (heavy.length || zod) process.exit(1);
}
