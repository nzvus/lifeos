/**
 * The replay's seeds (change 2026-12-13-names-folders, task 1): the addresses a crawl cannot reach
 * by links — Today opens things in place — taken from his export: every day with an entry, every
 * catalog thing's page and its box open in the Library, every session, one entry page per kind.
 * Written once per export and reused by every run, so the list never depends on the code under test.
 *
 *   npx tsx scripts/replay/seeds.ts <export.json> > seeds.json
 */
import { readFileSync } from "node:fs";
import { areaSlug, typeOfItem, typeSlug } from "../../packages/core/src/kinds/catalog";

type Row = Record<string, unknown>;
const file = JSON.parse(readFileSync(process.argv[2]!, "utf8")) as {
  tables: Record<string, Row[]>;
};
const t = (k: string) => file.tables[k] ?? [];
const live = (r: Row) => !r["deletedAt"];
const day = (iso: string) =>
  new Date(new Date(iso).getTime() - 4 * 3600_000).toLocaleDateString("sv-SE", {
    timeZone: "Europe/Rome",
  });

const urls = new Set<string>();
const entries = t("entries").filter(live);
for (const e of entries) if (e["startAt"]) urls.add(`/oggi/${day(String(e["startAt"]))}`);
for (const e of entries.filter((e) => e["kind"] === "session"))
  urls.add(`/corpo/sessione/${e["id"]}`);
const firstOfKind = new Map<string, string>();
for (const e of [...entries].sort((a, b) =>
  String(a["id"]).localeCompare(String(b["id"])),
))
  if (!firstOfKind.has(String(e["kind"])))
    firstOfKind.set(String(e["kind"]), String(e["id"]));
for (const id of firstOfKind.values()) urls.add(`/voce/${id}`);
for (const i of t("catalog_items").filter(live)) {
  const ty = typeOfItem(String(i["catalog"]));
  if (!ty) continue;
  urls.add(`/${areaSlug(ty)}/${typeSlug(ty)}/${i["id"]}`);
  if (i["catalog"] === "food" || i["catalog"] === "product")
    urls.add(`/cibo/elenco?vista=cibi&apri=${i["id"]}`);
  if (i["catalog"] === "recipe") urls.add(`/cibo/elenco?vista=pasti&apri=${i["id"]}`);
}
console.log(JSON.stringify([...urls].sort(), null, 1));
