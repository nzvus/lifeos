/**
 * `/oggi/elenco`, the bar's Library from Today. The index of every catalog («Tutto») is gone (his
 * W-07, and 29 Nov, W-21: «la pagina "Tutto" è deprecata e va rimossa»): the Library is an
 * area's (PAT-43), so this address opens the area he last had open (`ELENCO_COOKIE`, written by
 * the page itself), else Food. The old `?vista=cibi|pasti|esercizi` still lands on its list.
 */
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { areasIn } from "@/features/area-chips";
import { LIBRARY_COOKIE } from "@/features/library/library-cookie";

const MOVED: Record<string, string> = {
  cibi: "/cibo/elenco",
  pasti: "/cibo/elenco?vista=pasti",
  esercizi: "/corpo/elenco",
};

export default async function LibraryPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string | string[] }>;
}) {
  const asked = (await searchParams).vista;
  if (typeof asked === "string" && MOVED[asked]) redirect(MOVED[asked]);
  const last = (await cookies()).get(LIBRARY_COOKIE)?.value;
  const areas: readonly string[] = areasIn("elenco");
  redirect("/" + (last && areas.includes(last) ? last : areas[0]!) + "/elenco");
}
