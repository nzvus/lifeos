/**
 * The old «Aggiungi» page is gone (S6b, Q-178 (a)): the add is in place on Today (the dock, the empty
 * times). An old address goes to the day it named.
 */
import { redirect } from "next/navigation";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export default async function OldAdd({
  searchParams,
}: {
  searchParams: Promise<{ giorno?: string | string[] }>;
}) {
  const { giorno: day } = await searchParams;
  redirect(typeof day === "string" && ISO.test(day) ? "/oggi/" + day : "/oggi");
}
