"use client";
/** The live session's list of exercises to add or to change for: only a tap draws it, so it comes
 * once the page is drawn (`useLater`, W-237). */
import { useEffect } from "react";
import { AddTile, Group, ShutBox, type BoxEntry } from "@lifeos/kit";
import { add } from "@/i18n/add";

/** One of his exercises, with its closed box; `aliases`: found too. */
export type Findable = {
  id: string;
  name: string;
  aliases?: string[];
  uses?: number;
  entry: BoxEntry;
};

/** The «+» and «Cambia» (W-117): the app's one add (`AddTile`, PAT-109) — as Today's and the
 * Library's: the search in place, each result the exercise's own closed box (`ShutBox`), his
 * most used first; only exercises. The chip «+» opens it and shuts it (`onClose`). */
export function GymAdd({
  catalog,
  label,
  onPick,
  onClose,
}: {
  catalog: readonly Findable[];
  label: string;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  // one thing open at a time on the live screen (`useLiveGrown`): a tile that grows shuts it
  useEffect(() => {
    document.addEventListener("live-opens", onClose);
    return () => document.removeEventListener("live-opens", onClose);
  }, [onClose]);
  const results = [...catalog]
    .sort((a, b) => (b.uses ?? 0) - (a.uses ?? 0))
    .map((c) => ({
      id: c.id,
      name: c.name,
      ...(c.aliases ? { aliases: c.aliases } : {}),
      type: "exercise",
      node: <ShutBox entry={c.entry} />,
    }));
  return (
    <Group flow="live">
      <AddTile
        results={results}
        onPick={(r) => onPick(r.id)}
        onClose={onClose}
        words={{
          add: add.inPlace.title,
          search: label,
          name: add.inPlace.name,
          close: add.inPlace.close,
          none: add.inPlace.none,
        }}
      />
    </Group>
  );
}
