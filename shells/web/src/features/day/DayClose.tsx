"use client";
/**
 * «Chiudi la giornata» (S-T28, the boards' last button on Today): the person
 * says whether the food log is whole; E4 trusts a closed day's kcal by it.
 * Closed, it says how and can be reopened. A day closed whole is celebrated once, on its tap
 * (W-152, Q-488 (f)): the kit's `HolidayTile`; «manca qualcosa» stays plain.
 */
import { useState, useTransition } from "react";
import { HolidayTile, Group, Key, Say } from "@lifeos/kit";
import type { Closure } from "@lifeos/core/day";

const WORDS: Record<Closure, string> = {
  complete: "ho segnato tutto",
  partial: "manca qualcosa",
};

export function DayClose({
  closed,
  close,
}: {
  closed: Closure | null;
  close: (state: Closure | null) => Promise<boolean>;
}) {
  const [asking, setAsking] = useState(false);
  const [failed, setFailed] = useState(false);
  // the tap that closed it whole, in this visit: the party plays once, never on a reload
  const [party, setParty] = useState(false);
  const [pending, start] = useTransition();
  const send = (state: Closure | null) =>
    start(async () => {
      const ok = await close(state).catch(() => false);
      setFailed(!ok);
      if (ok) setAsking(false);
      setParty(ok && state === "complete");
    });

  if (closed)
    return (
      // outside the rail: one full-width row of tiles (his §333, W-11, W-12; VIS-111)
      <Group flow="keys">
        {closed === "complete" ? (
          <HolidayTile go={party}>Giornata chiusa: {WORDS[closed]}</HolidayTile>
        ) : (
          <Say as="tile">Giornata chiusa: {WORDS[closed]}</Say>
        )}
        <Key rank="act" off={pending} onPress={() => send(null)}>
          Riapri
        </Key>
      </Group>
    );
  return (
    <Group holds="things">
      {asking ? (
        <>
          <Say as="tile">Il cibo di questa giornata è tutto qui?</Say>
          <Group flow="keys">
            <Key rank="do" off={pending} onPress={() => send("complete")}>
              Ho segnato tutto
            </Key>
            <Key rank="act" off={pending} onPress={() => send("partial")}>
              Manca qualcosa
            </Key>
          </Group>
          <Say as="tile">
            Il dispendio si calcola dai giorni chiusi: uno con qualcosa in meno conta solo
            per quello che c&apos;è.
          </Say>
        </>
      ) : (
        <Group flow="keys">
          <Key rank="do" onPress={() => setAsking(true)}>
            Chiudi la giornata
          </Key>
        </Group>
      )}
      {failed && <Say as="tile">Non è stato salvato. Riprova.</Say>}
    </Group>
  );
}
