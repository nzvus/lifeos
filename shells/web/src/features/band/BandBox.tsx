"use client";
/**
 * «Smartband» in Impostazioni (W-233, BD-44): when the file was last read, the file's choice, and
 * — while the switch is off (`writes.ts`) — the last day as it would be written, sent nowhere.
 * Kit pieces only.
 */
import { useEffect, useSyncExternalStore } from "react";
import { Box, F, FactRow, type Fact as Tile } from "@lifeos/kit";
import type { BandHand } from "@lifeos/app/device/band";
import type { BandKind } from "@lifeos/core/band";
import { localParts } from "@lifeos/core/engines/time";
import { band as W } from "@/i18n/band";
import { choose, hear, looked, shownNow, type BandUser } from "./here";
import type { LastDay } from "./last-day";
import { BAND_WRITES } from "./writes";

export type BandBoxProps = BandUser & {
  hand: BandHand;
  /** The three types' names and the vitals' fields', the day's own words. */
  names: Record<BandKind, string>;
  fields: Record<string, string>;
};

export function BandBox({ hand, names, fields, ...user }: BandBoxProps) {
  const now = useSyncExternalStore(hear, shownNow, () => null);
  const s = now?.owner === user.owner ? now : null;
  const { owner, clock } = user;
  useEffect(() => {
    void looked(hand, user);
  }, [owner]); // the row's opening, once an owner
  const when = (at: Date) => localParts(at, clock.timeZone);
  const time = (at: Date) => F.time(when(at).minute);
  const read = s?.read ? new Date(s.read) : null;
  const last = BAND_WRITES ? null : s?.last;
  // a reading of today's says its hour alone
  const on = read && when(read).date !== when(new Date()).date ? when(read).date : null;
  return (
    <Box
      density="row"
      rail={false}
      // the kit draws its tiles in a banded box; with no icon its head holds the name at 320
      bands={!!last}
      lead={!last}
      entry={{
        fam: "settings",
        sub: "data",
        title: W.title,
        value: read ? (on ? F.DayShort(on) + " · " : "") + time(read) : "—",
        ...(last ? { meta: F.Day(last.day) } : {}),
        ...(s?.trouble ? { pills: [{ t: W.trouble[s.trouble], state: "warn" }] } : {}),
      }}
      acts={[{ label: W.pick, aria: W.pickAria, onClick: () => void choose(hand, user) }]}
    >
      {last && <FactRow label={W.last} facts={tilesOf(last, names, fields, time)} />}
    </Box>
  );
}

function tilesOf(
  { steps, night, vital }: LastDay,
  names: BandBoxProps["names"],
  fields: BandBoxProps["fields"],
  time: (at: Date) => string,
): Tile[] {
  return [
    ...(steps
      ? [
          {
            key: "steps",
            label: names.steps,
            shown: F.n(steps.n, 0),
            note: W.upTo(time(steps.to)),
          },
        ]
      : []),
    ...(night
      ? [
          {
            key: "night",
            label: names.sleep,
            shown: F.hm((+night.to - +night.from) / 60_000),
            note: time(night.from) + "–" + time(night.to),
          },
        ]
      : []),
    ...(vital
      ? [
          {
            key: "vitals",
            label: names.vitals,
            shown: F.num(vital.n, W.units[vital.field]),
            note: fields[vital.field]!,
          },
        ]
      : []),
  ];
}
