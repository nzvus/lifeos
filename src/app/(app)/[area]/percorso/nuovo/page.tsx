/** «Nuovo percorso» (movement slice 1): `?torna=` back to ⊕ → Tragitto when it came from there. */
import { requireOwner } from "@/app/_server/owner";
import { RouteForm } from "@/features/library/RouteForm";
import { saveRoute } from "./actions";

export default async function NewRoutePage({
  searchParams,
}: {
  searchParams: Promise<{ torna?: string | string[] }>;
}) {
  await requireOwner();
  const { torna: backParam } = await searchParams;
  const back = typeof backParam === "string" ? backParam : null;
  return (
    <RouteForm
      backHref={back ?? "/corpo/elenco?vista=percorsi"}
      action={saveRoute.bind(null, back)}
    />
  );
}
