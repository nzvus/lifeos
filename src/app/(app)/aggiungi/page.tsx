/**
 * The old Aggiungi page is gone (S6b, Q-178 (a)): the add is in place on Oggi (the dock, the empty
 * times). An old address goes to the day it named.
 */
import { redirect } from "next/navigation";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function OldAdd({
  searchParams,
}: {
  searchParams: Promise<{ giorno?: string | string[] }>;
}) {
  const { giorno } = await searchParams;
  redirect(typeof giorno === "string" && ISO.test(giorno) ? "/oggi/" + giorno : "/oggi");
}
