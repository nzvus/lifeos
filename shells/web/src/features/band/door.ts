/**
 * The address of one thing's row in Oggi (BD-44): the day, that type's row open and in sight. One
 * home for each graph, the same from wherever it is tapped. The day reads it by `rowToOpen`
 * (`features/day/band-row.ts`); `apri` is the Library's own word for it (`inLibrary`).
 */
import type { BandKind } from "@lifeos/core/band";
import type { IsoDate } from "@lifeos/core/engines/time";
import { AREA_HREF } from "../places";

export const inDay = (day: IsoDate, type: BandKind) =>
  AREA_HREF.oggi + "/" + day + "?apri=" + type;
