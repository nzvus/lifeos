// The renamer's word rule (change 2026-12-13-names-folders, task 3), one place for rename.ts and
// left.ts: words.json's map, and one identifier's English.
import { readFileSync } from "node:fs";
import path from "node:path";

const root = path.resolve(new URL("../..", import.meta.url).pathname);
export const map = JSON.parse(
  readFileSync(path.join(root, "scripts/rename/words.json"), "utf8"),
) as {
  keep: string[];
  words: Record<string, string>;
  alt?: Record<string, string>;
};

/** One identifier's English: its pieces (camel, snake, CONSTANT) each mapped, case kept. */
export function english(name: string): string {
  return name.replace(/[A-Z]{2,}(?![a-z])|[A-Z]?[a-zà-ÿ]+/g, (piece) => {
    const to = Object.hasOwn(map.words, piece.toLowerCase())
      ? map.words[piece.toLowerCase()]
      : undefined;
    if (!to) return piece;
    if (piece.length > 1 && piece === piece.toUpperCase())
      return to.replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase();
    if (piece[0] === piece[0]!.toUpperCase()) return to[0]!.toUpperCase() + to.slice(1);
    return to;
  });
}
