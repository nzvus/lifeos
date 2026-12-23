"use client";
/**
 * «Smartband» in Impostazioni (W-233, BD-44): when the file was last read, the file's choice, and
 * — while the switch is off (`writes.ts`) — the last day as it would be written, sent nowhere.
 * Kit pieces only.
 */
import { useEffect, useSyncExternalStore } from "react";
import {
  ActionRow,
  F,
  FactRow,
  InfoTile,
  ThingBox,
  type Fact as Tile,
} from "@lifeos/kit";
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
  // a reading of today's says its hour, an older one its day: the name keeps its room at 320
  const readOn = read && when(read).date;
  const on = readOn !== when(new Date()).date ? readOn : null;
  // open where there is something to do or to look at before the switch is on
  const ask = !BAND_WRITES || (!!s && (!read || !!s.trouble));
  return (
    <ThingBox
      key={ask ? "ask" : "read"}
      startOpen={ask}
      density="row"
      bands
      drawing={false}
      doors={[]}
      entry={{
        fam: "settings",
        sub: "data",
        title: W.title,
        value: read ? W.read(on ? F.dayShort(on) : time(read)) : "—",
      }}
    >
      <div className="k-zones">
        {last && <FactRow facts={tilesOf(last, readOn, names, fields)} label={W.last} />}
        {s?.trouble && <InfoTile text={W.trouble[s.trouble]} doubt />}
        <ActionRow
          actions={[
            {
              key: "pick",
              label: W.pick,
              aria: W.pickAria,
              onClick: () => void choose(hand, user),
            },
          ]}
        />
      </div>
    </ThingBox>
  );
}

/**
 * The day's facts: a label and its value, two lines a tile (VIS-111). The day itself is said only
 * where it is not the reading's own, which the head says (PRD-29).
 */
function tilesOf(
  { day, steps, night, vital }: LastDay,
  readOn: string | null,
  names: BandBoxProps["names"],
  fields: BandBoxProps["fields"],
): Tile[] {
  const tile = (key: string, label: string, shown: string): Tile => ({
    key,
    label,
    shown,
  });
  return [
    ...(day === readOn ? [] : [tile("day", W.day, F.DayShort(day))]),
    ...(steps ? [tile("steps", names.steps, F.n(steps.n, 0))] : []),
    ...(night
      ? [tile("night", names.sleep, F.hm((+night.to - +night.from) / 60_000))]
      : []),
    ...(vital
      ? [tile("vitals", fields[vital.field]!, F.num(vital.n, W.units[vital.field]))]
      : []),
  ];
}
