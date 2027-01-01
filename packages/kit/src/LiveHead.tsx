"use client";
/**
 * The live screen's head (PAT-63; `LiveRun.tsx` has the rest). Apart from it: Oggi draws a session's
 * card with that file, and never a head.
 * - `LiveHead`: the row's score tile (the shut-row score of every box, his §234) beside the
 *   `LiveStrip`, all 44 high; a tap on the score grows it into its chart and criteria (PAT-13), one
 *   on the strip into what it shows, how far and the time left (PAT-115, `live-says.ts`);
 *   the name held shows the whole thing's verbs in their place (Q-581 (a)).
 */
import { useEffect, useState } from "react";
import { RowScore } from "./Box";
import { useHold } from "./hold";
import { LiveStrip, type LiveStripData } from "./Live";
import { onStep, opensAlone, useLiveGrown, verbTiles, type LiveVerb } from "./LiveRun";
import { Score, type CriteriaData } from "./Score";

/** The head's two tiles that grow. */
const SCORE = "score";
const STRIP = "strip";

export function LiveHead({
  name,
  score,
  scoreLabel: scoreLabel,
  held,
  strip,
}: {
  /** The thing's name alone, a tile at the far left, the score after it (W-116: «Pull»). */
  name?: string | undefined;
  /** The score so far; none: the strip alone. */
  score?: CriteriaData | undefined;
  /** «Il voto: aprilo». */
  scoreLabel: string;
  /** The whole thing's verbs: the name held shows them in place of the score and the strip, a
   * tap on it (its aria `shut`) puts those back. None now: the name is only read. */
  held?: { label: string; shut: string; verbs: readonly LiveVerb[] } | undefined;
  /** The `LiveStrip`'s: how far all of it is. */
  strip?: LiveStripData | undefined;
}) {
  const [on, setOn] = useState(false);
  const grown = useLiveGrown(undefined, onStep);
  // the verbs take the head's place: no voto there to hang from
  const hold = useHold(held && (() => (opensAlone(), setOn(true))));
  const none = !held;
  // the verbs gone (a set starts): the head is back, and stays so when they return
  useEffect(() => {
    if (none) setOn(false);
  }, [none]);
  const Part = score && grown.key === SCORE && grown.inside?.GrownPart;
  const says = strip && grown.key === STRIP ? grown.inside : null;
  const row = on && held && (
    <div className="k-livehead held" role="group" aria-label={held.label}>
      <button
        type="button"
        className="k-livename"
        data-press="open"
        aria-label={name + ": " + held.shut}
        aria-expanded="true"
        onClick={() => setOn(false)}
      >
        <span>{name}</span>
      </button>
      {verbTiles(held.verbs)}
    </div>
  );
  const title = held ? (
    <button type="button" className="k-livename" aria-expanded="false" {...hold}>
      {name}
    </button>
  ) : (
    <span className="k-livename">{name}</span>
  );
  return (
    <>
      {row || (
        <div className="k-livehead">
          {name && title}
          {score && (
            <button
              type="button"
              className={"k-livevoto" + (Part ? " k-grown" : "")}
              aria-label={scoreLabel}
              aria-expanded={!!Part}
              onClick={() => grown.toggle(SCORE)}
              {...grown.tile(SCORE)}
            >
              <RowScore score={score} />
            </button>
          )}
          {strip && (
            <LiveStrip
              {...strip}
              tap={{
                type: "button",
                "aria-expanded": !!says,
                onClick: () => grown.toggle(STRIP),
                ...grown.tile(STRIP),
              }}
            />
          )}
        </div>
      )}
      {says && strip && (
        <says.SignPart key={STRIP} grown={grown} said={says.stripSaid(strip)} />
      )}
      {Part && (
        <Part grown={grown} label={scoreLabel}>
          <Score data={score} initialOpen />
        </Part>
      )}
    </>
  );
}
