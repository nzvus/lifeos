/**
 * The device's worker as the web shell builds it (ADR-0070, W-237 A1): `@lifeos/app`'s, with the
 * loader Oggi's page uses, so a whole day is read on the device by the same functions, and the
 * acts its actions run (`day-acts.ts`, the band's facts: `band-acts.ts`). A read never writes the Piano there (`write: false`,
 * `day-load.ts`): two places that each wrote a blocco's entry would give it two ids. Packed by `scripts/device-worker.mjs`, never by Next.
 */
import "@lifeos/app/device/worker";
import { setActs } from "@lifeos/app/device/acts";
import { setDayReader } from "@lifeos/app/device/day";
import { setDraw, type Draw } from "@lifeos/app/device/painted";
import { BAND_ACTS } from "../band-acts";
import { DAY_ACTS } from "./day-acts";
import { loadDay } from "./day-load";
import { wristDay } from "./day-wrist";

setDayReader((db, owner, at) => loadDay(db, owner, { ...at, write: false }));
/** The drawing ahead (`day-html.tsx`), a file apart: its address is the build's. */
declare const DEVICE_DRAWING: string;
setDraw(async () => ((await import(DEVICE_DRAWING)) as { default: Draw }).default);
setActs({ ...DAY_ACTS, ...BAND_ACTS, wristDay });
