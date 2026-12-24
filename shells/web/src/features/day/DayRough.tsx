"use client";
/**
 * A day not closed, said roughly (BD-46): how much was eaten in the whole day, what is logged
 * included, as a level with its kcal or a round number. A tap says it, another changes it, the
 * same one takes it back; a typed number goes with a 0 or with «Togli».
 */
import { useState, useTransition } from "react";
import { BareField, Choices, F, Group, InfoTile, Key } from "@lifeos/kit";
import {
  notUnder,
  ROUGH_MAX_KCAL,
  roughLevels,
  type KcalRange,
  type RoughDay,
  type UsualDay,
} from "@lifeos/core/engines/body/rough";
import { rough as W } from "@/i18n/rough";

const words = (r: KcalRange) =>
  r.low === r.high ? F.num(r.low, "kcal") : F.range(r.low, r.high, "kcal");

export function DayRough({
  usual,
  eaten,
  said,
  say,
}: {
  /** Their usual day; null with too few days: only a number. */
  usual: UsualDay | null;
  /** The kcal logged: no level and no number is under it. */
  eaten: number;
  said: RoughDay | null;
  say: (rough: RoughDay | null) => Promise<boolean>;
}) {
  const typed = said?.level === null ? String(said.low) : "";
  const [text, setText] = useState(typed);
  const [refused, setRefused] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const levels = usual ? roughLevels(usual, eaten) : [];
  const send = (r: RoughDay | null) =>
    start(async () => {
      const ok = await say(r).catch(() => false);
      setRefused(ok ? null : W.failed);
      if (ok) setText(r?.level === null ? String(r.low) : "");
    });
  const pick = (key: string) => {
    const l = levels.find((x) => x.level === key);
    if (l && !pending) send(said?.level === key ? null : l);
  };
  const type = () => {
    const n = Number(text.replace(/[.\s]/g, ""));
    if (pending || text.trim() === "") return;
    if (n === 0) return send(null);
    if (!Number.isInteger(n) || n < 0) return setRefused(W.digits);
    if (n < eaten) return setRefused(W.under(F.num(Math.round(eaten), "kcal")));
    if (n > ROUGH_MAX_KCAL) return setRefused(W.over);
    send({ level: null, low: n, high: n });
  };
  return (
    <Group holds="rows">
      {said ? (
        <InfoTile title={W.said} text={W.wide(words(notUnder(said, eaten)))} />
      ) : (
        <InfoTile text={W.ask} />
      )}
      <Choices
        label={W.said}
        options={levels.map((l) => ({
          key: l.level,
          label: W.levels[l.level] + " " + words(l),
          on: said?.level === l.level,
        }))}
        onPick={pick}
      />
      <Group flow="line">
        <BareField
          label={W.number}
          placeholder={W.typed}
          digits
          beside
          value={text}
          onValue={setText}
          onEnter={type}
        />
        {typed !== "" && text === typed ? (
          <Key rank="act" off={pending} onPress={() => send(null)}>
            {W.drop}
          </Key>
        ) : (
          <Key rank="act" off={pending || text.trim() === ""} onPress={type}>
            {W.write}
          </Key>
        )}
      </Group>
      {refused && <InfoTile text={refused} />}
    </Group>
  );
}
