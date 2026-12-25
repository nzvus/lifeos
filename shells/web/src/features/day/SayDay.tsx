"use client";
/**
 * The day's food said whole or roughly, at the foot of its timeline (BD-46, ACT-44, ACT-50): the
 * kit's `DayTotal`. What a tap says is shown at once; the server's answer then holds, a save not
 * done puts it back and says so (`stored`); each has its «Annulla». What was pulled and not said
 * is kept for its day (`kept.ts`). A day closed whole is celebrated once, on its tap, never on a
 * reload (W-152).
 */
import { useState } from "react";
import { DayTotal, stored, type DaySaid } from "@lifeos/kit";
import { usePending } from "@/features/add/pending";
import { undoOf } from "@/features/add/things-view";
import { rough as W } from "@/i18n/rough";
import type { Asked } from "@lifeos/core/sync/asked";
import { askOnce } from "./ask-once";
import { kept as unsaid } from "./kept";
import type { LoggedMeal } from "./said-day";

const words = (said: DaySaid, size: string) =>
  said === null ? W.open : said === "whole" ? W.whole : W.range(size + "\u00a0kcal");

export function SayDay({
  day,
  meals,
  said: kept,
  say,
  revert,
}: {
  day: string;
  meals: readonly LoggedMeal[];
  /** As the server holds it. */
  said: DaySaid;
  say: (said: DaySaid, by: Asked) => Promise<{ undo: string | null } | null>;
  revert: (token: string) => Promise<boolean>;
}) {
  const toast = usePending()?.say;
  const held = JSON.stringify(kept);
  // what a tap said over what the server held then; anything newer from there wins
  const [tapped, setTapped] = useState<{ over: string; said: DaySaid } | null>(null);
  if (tapped && tapped.over !== held) setTapped(null);
  const [party, setParty] = useState(false);
  const [saving, setSaving] = useState(false);
  const mine = () => unsaid.totals.get(day) ?? { lost: [] };
  const send = async (said: DaySaid, size: string) => {
    setSaving(true);
    setParty(false);
    setTapped({ over: held, said });
    await stored(
      async () => {
        const what = JSON.stringify(said);
        const done = await askOnce(unsaid.totals, day, { lost: [] }, what, (by) =>
          say(said, by),
        );
        if (!done) return false;
        setParty(said === "whole");
        toast?.(words(said, size), undoOf(revert, done));
        return true;
      },
      (why) => {
        setTapped(null);
        toast?.(why);
      },
      W.unanswered,
    );
    setSaving(false);
  };
  return (
    <DayTotal
      meals={meals}
      said={tapped ? tapped.said : kept}
      party={party}
      saving={saving}
      draft={() => mine().draft}
      onDraft={(pulled) =>
        void unsaid.totals.set(day, { ...mine(), draft: pulled ?? undefined })
      }
      onSay={(said, size) => void send(said, size)}
    />
  );
}
