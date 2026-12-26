"use client";
/**
 * Impostazioni → «Oggi su questo telefono» (W-237 (6)): the switch of Oggi kept on the device, for
 * the phone's app, which has no address bar. Drawn only where the app has the hand of `ring.ts`:
 * a browser and an older app see nothing. It turns nothing itself: it goes to the two addresses
 * that do (`app/device/start.ts` `turn`), so the way back sends what waits (`leave.ts`).
 */
import { useEffect, useState } from "react";
import { Field } from "@lifeos/kit";
import { ringHand } from "@lifeos/app/device/ring";
import { localLevel } from "@lifeos/app/device/start";
import { ownDay as W } from "@/i18n/own-day";

export function OwnDay() {
  const [on, setOn] = useState<boolean | null>(null);
  useEffect(() => {
    if (ringHand()) setOn(localLevel() === "oggi");
  }, []);
  if (on === null) return null;
  return (
    <Field
      name="own-day"
      label={W.label}
      type="choice"
      required
      defaultValue={on ? "oggi" : "no"}
      help={W.help}
      onChange={(to) => {
        if ((to === "oggi") !== on) location.assign("/oggi?locale=" + to);
      }}
      options={[
        { value: "no", label: W.off },
        { value: "oggi", label: W.on },
      ]}
    />
  );
}
