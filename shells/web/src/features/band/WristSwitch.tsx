"use client";
/**
 * Impostazioni → «Giornata sulla smartband» (W-233 (7), R-62): the one switch of the day sent to
 * the band's app (`wrist.ts`), off until the user turns it on. Drawn only where the phone app can
 * give a message to the band: a browser and an older app see nothing.
 */
import { useState } from "react";
import { F, Field } from "@lifeos/kit";
import type { BandHand } from "@lifeos/app/device/band";
import { localLevel } from "@lifeos/app/device/start";
import { wrist as W } from "@/i18n/band";
import { bandIn, turnWrist, wristKept, type NoBand } from "./wrist";

export function WristSwitch({ hand, owner }: { hand: BandHand; owner: string }) {
  const [kept] = useState(() => wristKept(owner, window.localStorage));
  const [now, setNow] = useState(kept.get);
  const [no, setNo] = useState<NoBand | "day" | null>(null);
  // a refused «Acceso» draws the keys again, on what is true
  const [turn, setTurn] = useState(0);
  if (!hand.show) return null;
  const on = now.to !== null;
  const put = (to: string | null, why: typeof no = null) => {
    if (!why) turnWrist(kept, to);
    setNo(why);
    setNow(kept.get());
    setTurn((n) => n + 1);
  };
  const pick = async (to: string) => {
    if (to === "no") return put(null);
    if (on) return;
    if (localLevel() !== "oggi") return put(null, "day");
    const band = await bandIn(hand);
    if ("no" in band) put(null, band.no);
    else put(band.to);
  };
  const sent = now.sent === null ? null : new Date(now.sent);
  const last =
    sent && W.sent(F.time(sent.getHours() * 60 + sent.getMinutes()), sent.getDate());
  return (
    <Field
      key={turn}
      name="wrist"
      label={W.label}
      type="choice"
      required
      defaultValue={on ? "yes" : "no"}
      help={no ? W.no[no] : on && last ? last : W.help}
      onChange={(to) => void pick(to)}
      options={[
        { value: "no", label: W.off },
        { value: "yes", label: W.on },
      ]}
    />
  );
}
