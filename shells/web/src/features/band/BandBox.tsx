"use client";
/**
 * «Smartband» in Impostazioni (W-233, BD-44): how many days the server has and up to when, never
 * only that the file was read; when that is old, who did not answer and what to do; the file's
 * choice, and its last day, each thing a door to its row in Oggi (W-264).
 * Kit pieces only, but for the tiles that are links (`Tiles`).
 */
import { useEffect, useSyncExternalStore } from "react";
import { F, ThingBox, FactRow, type Fact, Group, InfoTile } from "@lifeos/kit";
import type { BandHand } from "@lifeos/app/device/band";
import type { BandKind } from "@lifeos/core/band";
import { VITALS_SHOWN } from "@lifeos/core/band/shown";
import { localParts } from "@lifeos/core/engines/time";
import { band as W } from "@/i18n/band";
import { PickFile } from "./BandAsk";
import { inDay } from "./door";
import { hear, looked, opened, shownNow, type BandUser, type Shown } from "./here";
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
    // the row's opening, once an owner; a file newer than the last run is sent too
    void looked(hand, user).then(() => opened(hand, user));
  }, [owner]);
  const when = (at: Date) => localParts(at, clock.timeZone);
  const time = (at: Date) => F.time(when(at).minute);
  const read = !!s?.read;
  const last = s?.last;
  const to = s?.to ? new Date(s.to) : null;
  const mute = s ? muteNow(s, Date.now()) : null;
  // open where there is something to do or to look at before the switch is on
  const ask = !BAND_WRITES || (!!s && (!read || !!s.trouble || !!mute));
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
        value: s?.days.length ? W.saved(s.days.length) : read ? W.unsaved : "—",
      }}
    >
      <Group flow="tiles">
        {to && (
          <FactRow
            label={W.upTo}
            facts={[
              {
                key: "to",
                label: W.upTo,
                shown: F.dayShort(when(to).date) + " · " + time(to),
                doubt: !!mute,
              },
            ]}
          />
        )}
        {mute && <InfoTile {...W.mute[mute]} doubt />}
        {mute === "gadgetbridge" && (
          <FactRow
            label={W.switches}
            facts={W.switch.map(([label, shown]) => ({
              key: shown!,
              label: label!,
              shown: shown!,
            }))}
          />
        )}
        {last && (
          <FactRow
            label={W.last}
            facts={tilesOf(last, to && when(to).date, names, fields)}
          />
        )}
        <PickFile hand={hand} user={user} trouble={s?.trouble ?? null} />
      </Group>
    </ThingBox>
  );
}

/** Older than this, what the server has is late: Gadgetbridge writes its file every hour or three. */
export const LATE_MS = 4 * 3_600_000;
/** Who did not answer, said only while what the server has is late. */
export const muteNow = ({ mute, to }: Pick<Shown, "mute" | "to">, now: number) =>
  now - (to ?? 0) > LATE_MS ? mute : null;

/**
 * The day's facts: a label and its value, two lines a tile (VIS-111). The day itself is said only
 * where it is not the last one saved, which the tile above says (PRD-29). A thing's tile opens its row in
 * Oggi, on this day (BD-44).
 */
export function tilesOf(
  { day, steps, night, vital }: LastDay,
  savedOn: string | null,
  names: BandBoxProps["names"],
  fields: BandBoxProps["fields"],
): Fact[] {
  const tile = (key: string, label: string, shown: string, type?: BandKind): Fact => ({
    key,
    label,
    shown,
    ...(type ? { href: inDay(day, type) } : {}),
  });
  return [
    ...(day === savedOn ? [] : [tile("day", W.day, F.DayShort(day))]),
    ...(steps ? [tile("steps", names.steps, F.n(steps.n, 0), "steps")] : []),
    ...(night
      ? [tile("night", names.sleep, F.hm((+night.to - +night.from) / 60_000), "sleep")]
      : []),
    ...(vital
      ? [
          tile(
            "vitals",
            fields[vital.field]!,
            F.num(vital.n, W.units[vital.field]),
            // its row is on no screen yet: no door to it
            VITALS_SHOWN ? "vitals" : undefined,
          ),
        ]
      : []),
  ];
}
