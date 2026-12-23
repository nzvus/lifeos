"use client";
/**
 * «Smartband» in Impostazioni (W-233, BD-44): when the file was last read, the file's choice, and
 * the file's last day, each thing a door to its row in Oggi (W-264).
 * Kit pieces only, but for the tiles that are links (`Tiles`).
 */
import { useEffect, useSyncExternalStore } from "react";
import { ActionRow, F, InfoTile, ThingBox } from "@lifeos/kit";
import type { BandHand } from "@lifeos/app/device/band";
import type { BandKind } from "@lifeos/core/band";
import { VITALS_SHOWN } from "@lifeos/core/band/shown";
import { localParts } from "@lifeos/core/engines/time";
import { band as W } from "@/i18n/band";
import { inDay } from "./door";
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
  const last = s?.last;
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
        {last && <Tiles tiles={tilesOf(last, readOn, names, fields)} />}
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

/** A fact; `href`: the tile is the door to its row in Oggi. */
type Tile = { key: string; label: string; shown: string; href?: string };

/**
 * The kit's row of facts (`FactRow`), its tiles links. shortcut: the kit's `Fact` has no `href`,
 * so its marks are written here; they go when it has one.
 */
function Tiles({ tiles }: { tiles: readonly Tile[] }) {
  return (
    <div className="k-hrow k-kinrow k-facts" role="group" aria-label={W.last}>
      {tiles.map(({ key, label, shown, href }) => {
        const says = (
          <>
            <span className="k-factlabel">{label}</span>
            <span className="k-factv">{shown}</span>
          </>
        );
        return href ? (
          <a key={key} data-f={key} className="k-fact k-plain" href={href}>
            {says}
          </a>
        ) : (
          <span key={key} data-f={key} className="k-fact">
            {says}
          </span>
        );
      })}
    </div>
  );
}

/**
 * The day's facts: a label and its value, two lines a tile (VIS-111). The day itself is said only
 * where it is not the reading's own, which the head says (PRD-29). A thing's tile opens its row in
 * Oggi, on this day (BD-44).
 */
export function tilesOf(
  { day, steps, night, vital }: LastDay,
  readOn: string | null,
  names: BandBoxProps["names"],
  fields: BandBoxProps["fields"],
): Tile[] {
  const tile = (key: string, label: string, shown: string, type?: BandKind): Tile => ({
    key,
    label,
    shown,
    ...(type ? { href: inDay(day, type) } : {}),
  });
  return [
    ...(day === readOn ? [] : [tile("day", W.day, F.DayShort(day))]),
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
