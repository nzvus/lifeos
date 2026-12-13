/** An area's Elenco (map D, ADR-0059): Cibo and Corpo show their shelves (`./shelves`), the others `../area-index`. */
import { AreaIndex } from "../area-index";
import { AreaShelves, hasShelves } from "./shelves";

export default async function Page(props: {
  params: Promise<{ area: string }>;
  searchParams: Promise<{
    vista?: string | string[];
    cerca?: string | string[];
    apri?: string | string[];
  }>;
}) {
  const { area } = await props.params;
  if (hasShelves(area)) {
    const { vista: view, cerca: search, apri: openParam } = await props.searchParams;
    return (
      <AreaShelves
        area={area}
        vista={typeof view === "string" ? view : undefined}
        // a name tapped in an open box elsewhere (his §160, §210): its search, it open
        {...(typeof search === "string" ? { find: search } : {})}
        // a members table's link tile (his §369): the thing by id, it open
        {...(typeof openParam === "string" ? { open: openParam } : {})}
      />
    );
  }
  return <AreaIndex params={props.params} tab="elenco" />;
}
