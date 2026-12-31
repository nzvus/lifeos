/**
 * «Un foglio per tipo» (V-14, ADR-0052 C, W-160): one kind's entries (`tipo`), all or from a day
 * (`dal`) to a day (`al`), or one thing alone (`cosa`): a CSV to open in a spreadsheet, or with
 * `come=testo` the same rows as text to paste; `come=cose`, the things that kind can be asked for.
 */
import { ownerClock } from "@/app/_server/clock";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import {
  readKindTable,
  readKindThings,
  tableAsk,
  toCsv,
  toText,
} from "@lifeos/core/account/csv";
import { inWords, kindWord, thingOptions } from "@/features/account/export-words";
import { exported as W } from "@/i18n/export";

const KEPT = { "cache-control": "no-store" };

export async function GET(request: Request): Promise<Response> {
  const owner = await requireOwner();
  const q = new URL(request.url).searchParams;
  const ask = tableAsk({
    kind: q.get("tipo"),
    from: q.get("dal"),
    to: q.get("al"),
    thing: q.get("cosa"),
  });
  if (!ask) return new Response(W.bad, { status: 400 });
  const db = await getDb();
  if (q.get("come") === "cose")
    return Response.json(thingOptions(await readKindThings(db, owner, ask.kind)), {
      headers: KEPT,
    });
  const { clock } = await ownerClock();
  const t = await readKindTable(db, owner, ask, clock.timeZone);
  const { header, rows } = inWords(t);
  if (q.get("come") === "testo") {
    const { from, to } = ask;
    const title = W.heading({
      ...{ kind: kindWord(ask.kind), thing: t.thing, from, to },
      rows: rows.length,
    });
    return Response.json(
      { text: toText(title, header, rows), rows: rows.length },
      { headers: KEPT },
    );
  }
  const day = new Date().toISOString().slice(0, 10);
  const span = ask.from || ask.to ? `${ask.from ?? "inizio"}_${ask.to ?? "oggi"}` : day;
  return new Response(toCsv(header, rows), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="lifeos-${ask.kind}-${span}.csv"`,
      ...KEPT,
    },
  });
}
