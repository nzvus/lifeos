"use client";
/**
 * The day's food said whole or roughly, at the foot of its timeline (BD-46, ACT-44, ACT-50): the
 * kit's `DayTotal`. What a tap says is shown at once; the server's answer then holds, a save not
 * done puts it back and says so (`stored`); each has its «Annulla». A day closed whole is
 * celebrated once, on its tap, never on a reload (W-152).
 */
import { useRef, useState } from "react";
import { DayTotal, F, stored, type DaySaid } from "@lifeos/kit";
import { usePending } from "@/features/add/pending";
import { undoOf } from "@/features/add/things-view";
import { rough as W } from "@/i18n/rough";
import type { LoggedMeal } from "./said-day";

const words = (said: DaySaid) =>
  said === null
    ? W.open
    : said === "whole"
      ? W.whole
      : W.range(
          said.low === said.high
            ? F.num(said.low, "kcal")
            : F.range(said.low, said.high, "kcal"),
        );

export function SayDay({
  meals,
  said: kept,
  say,
  revert,
}: {
  meals: readonly LoggedMeal[];
  /** As the server holds it. */
  said: DaySaid;
  say: (said: DaySaid) => Promise<{ undo: string | null } | null>;
  revert: (token: string) => Promise<boolean>;
}) {
  const toast = usePending()?.say;
  const held = JSON.stringify(kept);
  // what a tap said over what the server held then; anything newer from there wins
  const [tapped, setTapped] = useState<{ over: string; said: DaySaid } | null>(null);
  if (tapped && tapped.over !== held) setTapped(null);
  const [party, setParty] = useState(false);
  const saving = useRef(false);
  const send = async (said: DaySaid) => {
    if (saving.current) return;
    saving.current = true;
    setParty(false);
    setTapped({ over: held, said });
    await stored(
      async () => {
        const done = await say(said);
        if (!done) return false;
        setParty(said === "whole");
        toast?.(words(said), undoOf(revert, done));
        return true;
      },
      (why) => {
        setTapped(null);
        toast?.(why);
      },
    );
    saving.current = false;
  };
  return (
    <DayTotal
      meals={meals}
      said={tapped ? tapped.said : kept}
      party={party}
      onSay={(said) => void send(said)}
    />
  );
}
