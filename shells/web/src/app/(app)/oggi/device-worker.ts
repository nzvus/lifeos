/**
 * The device's worker as the web shell builds it (ADR-0070, W-237 A1): `@lifeos/app`'s, with the
 * loader Oggi's page uses, so a whole day is read on the device by the same functions. It only
 * reads there (`write: false`, `day-load.ts`). Packed by `scripts/device-worker.mjs`, never by Next.
 */
import "@lifeos/app/device/worker";
import { setDayReader } from "@lifeos/app/device/day";
import { loadDay } from "./day-load";

setDayReader((db, owner, at) => loadDay(db, owner, { ...at, write: false }));
