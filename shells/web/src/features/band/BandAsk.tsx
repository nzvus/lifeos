"use client";
/**
 * Why nothing of the band is in Oggi, said there, and one tap to mend it (W-233, BD-44): the file
 * never chosen, moved, refused or not readable. The same two pieces as in the Smartband row of
 * Impostazioni (`BandBox`). With the file read there is nothing here: the day's rows speak.
 */
import { useSyncExternalStore } from "react";
import { ActionRow, InfoTile } from "@lifeos/kit";
import type { BandHand } from "@lifeos/app/device/band";
import { band as W } from "@/i18n/band";
import { choose, hear, shownNow, type BandUser, type Shown } from "./here";
import type { Trouble } from "./run";

/** What is wrong with the file, when something is, and the phone's picker. */
export function PickFile({
  hand,
  user,
  trouble,
  title,
}: {
  hand: BandHand;
  user: BandUser;
  trouble: Trouble | null;
  title?: string;
}) {
  return (
    <>
      {trouble && (
        <InfoTile {...(title ? { title } : {})} text={W.trouble[trouble]} doubt />
      )}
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
    </>
  );
}

/** What Oggi says: nothing while the file is read, or before it was looked at. */
export function saidInDay(now: Shown | null, owner: string): Trouble | null {
  const trouble = now?.owner === owner ? now.trouble : null;
  // «absent»: the file is read all the same, and choosing another mends nothing
  return trouble === "absent" ? null : trouble;
}

export function BandAsk({ hand, ...user }: BandUser & { hand: BandHand }) {
  const now = useSyncExternalStore(hear, shownNow, () => null);
  const trouble = saidInDay(now, user.owner);
  if (!trouble) return null;
  // the section's own rows, no box's group: there the key ended 4 px short of the tile (VIS-63)
  return <PickFile hand={hand} user={user} trouble={trouble} title={W.title} />;
}
