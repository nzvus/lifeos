"use client";
/**
 * GrownPart — what a grown tile shows (PAT-13; front-map `kinds.md` 9, the user's 26 Dec, way B:
 * «non mi piace nemmeno il testo libero», «mi sta bene che venga unito tutta l'area»): one area
 * with the tile above it, and inside it only tiles. A dark one is read (`ReadTile`), a light one is
 * touched, the chosen one is ink (`ChoiceList` `inside`). A tile takes the width of its words: two
 * short ones share a line, a long one has its own; a line is always full (rule 04). Come late, all
 * of it: its users have it from `useInside`, never by an import (`inside-late.ts`).
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { AboutTile, useAbout } from "./About";
import { afterName } from "./after-name";
import { ChoiceList } from "./ChoiceList";
import { Glyph } from "./Glyph";
import type { Grown } from "./grown";
import { useGrowing } from "./growing";
import { limitSaid, macroRings } from "./macro-rings";
import { MacroColumns } from "./NutrientColumns";
import { InfoTile } from "./InfoTile";
import { NAME, nutrientsL1, type NutrientsData } from "./nutrient-rows";
import { sourceWord, type NumberSource } from "./number-source";
import { ringSaid } from "./nutrient-says";
import { RingBar } from "./RingBar";
import { valueSaid } from "./sign-says";
import { WORDS } from "./words";

export function GrownPart({
  grown,
  label,
  tint,
  children,
}: {
  /** The tile it hangs from; none: an area of its own (a measure's, in the half «Nutrienti»). */
  grown?: Grown;
  label: string;
  /** Its tile's own colour (a brand's): the area's ground. */
  tint?: string;
  children: ReactNode;
}) {
  const part = useGrowing(grown);
  return (
    <div
      ref={part}
      className={"k-grownpart" + (grown ? "" : " alone") + (tint ? " tinted" : "")}
      style={tint ? ({ "--kin": tint } as CSSProperties) : undefined}
      role="group"
      aria-label={label}
      onKeyDown={grown?.onKeyDown}
    >
      {children}
    </div>
  );
}

/** One thing to read: its name in bold, then what it says on the same line (`kinds.md` 4). */
export function ReadTile({ name, children }: { name?: string; children?: ReactNode }) {
  return (
    <span className="k-readtile">
      {name !== undefined && (
        <>
          <b>{name}</b>{" "}
        </>
      )}
      {children}
    </span>
  );
}

/** A thing's «cos'è» as tiles: each half of it, what it counts in, whose words they are. */
export function AboutTiles({
  of,
  title,
  whole = false,
}: {
  of: string;
  /** None: the name its words carry. */
  title?: string;
  /** Its numbers are not per 100 g here: not said (W-56). */
  whole?: boolean;
}) {
  const a = useAbout(of);
  if (!a) return null;
  const what = whole ? a.what.replace(WORDS.per100, "") : a.what;
  const says: readonly (readonly [name: string, text: string])[] = [
    ...(a.says ?? [[title ?? a.name ?? "", what] as const]),
    [WORDS.touches.toLowerCase(), a.touches],
  ];
  return (
    <>
      {says
        .filter(([, text]) => text)
        .map(([name, text]) => (
          <ReadTile key={name} name={name}>
            {afterName(text)}
          </ReadTile>
        ))}
      {/* a source is a title: written as it is */}
      {a.source && <ReadTile name={WORDS.aboutSource}>{a.source}</ReadTile>}
    </>
  );
}

/** Where a number comes from: its word where neither its head nor a choice says it, its choices. */
export function SourceTiles({
  from,
  headSays = false,
  oneLine = false,
  onShut,
}: {
  from: NumberSource | undefined;
  headSays?: boolean;
  /** All on one line: a word no choice says («tuo») stands first among them, the one on. */
  oneLine?: boolean;
  onShut: () => void;
}) {
  const word = headSays ? undefined : sourceWord(from);
  const choose = from?.choose;
  if (oneLine && word && choose)
    return (
      <ChoiceList
        inside
        {...choose}
        options={[{ value: choose.value, label: word }, ...choose.options]}
        onShut={onShut}
      />
    );
  return (
    <>
      {word && <ReadTile name={WORDS.numberFrom}>{word}</ReadTile>}
      {choose && <ChoiceList inside {...choose} onShut={onShut} />}
    </>
  );
}

/**
 * What a macro's ring, or the kcal's bar, grows into (W-273; the picture the user picked, 26 Dec, on
 * thin lines, 27 Dec: «troppo testuali… possono essere più sottili»): its limit with its bar and the
 * rest of the fats, one line; where its number comes from, one line. What it is, what it counts in
 * and whose words they are stand behind the small tile at a line's end, or at once where there is
 * nothing else to say. Its kinds and foods stay in the half «Nutrienti»; a day has no halves
 * (`day`), so its bar and its kinds are here.
 */
export function MeasurePart({
  grown,
  data,
  k,
  whole = false,
  day = false,
  from,
}: {
  grown: Grown;
  data: NutrientsData;
  /** «kcal», or a macro's key. */
  k: string;
  whole?: boolean;
  day?: boolean;
  from?: NumberSource | undefined;
}) {
  const of = "nutrient:" + k;
  const ring = macroRings(data).find((r) => r.key === k);
  const limit = ring && limitSaid(data, ring);
  const m = day && nutrientsL1(data).macros.find((x) => x.key === k);
  const others = data.macros.find((x) => x.key === k)?.others;
  const said = ring
    ? ringSaid(ring, others)
    : k === "kcal" && !data.kcal
      ? valueSaid({
          unit: "kcal",
          done: WORDS.energy,
          parts: [{ state: "done", v: null }],
        })
      : null;
  const title = ring ? NAME[ring.key] : WORDS.kcal;
  const sourced = !!from?.choose || !!sourceWord(from);
  const [asked, ask] = useState(false);
  const known = !!useAbout(of);
  // the small tile stands once: on the day's bar, else on the source's line, else on the limit's
  const small = known && (day || sourced || !!limit);
  const what = small && (
    <button
      type="button"
      className={"k-grownask" + (asked ? " on" : "")}
      aria-expanded={asked}
      aria-label={WORDS.whatIs(title)}
      onClick={(e) => {
        const part = e.currentTarget.closest(".k-grownpart");
        flushSync(() => ask(!asked));
        // what it opened comes in sight above the dock
        if (!asked) part?.scrollIntoView({ block: "nearest" });
      }}
    >
      <Glyph of={{ ui: "about" }} size="s" />
    </button>
  );
  return (
    <GrownPart grown={grown} label={title}>
      {day && (
        <div className="k-grownline">
          <RingBar data={data} k={k} />
          {what}
        </div>
      )}
      {/* what its signs mean, with this place's numbers; none drawn, none said (PAT-115) */}
      {said && <InfoTile {...said} explain={{ open: true }} />}
      {limit && (
        <div className="k-grownline">
          <ReadTile name={limit.name}>
            <span className="k-track" aria-hidden="true">
              <span
                className="k-seg"
                style={{ width: limit.w, background: ring.color }}
              />
            </span>
            <span>
              {limit.v} <span className="k-meta">su {limit.of}</span>
            </span>
          </ReadTile>
          {/* the two go to a next line together: it ends with the small tile, never is it alone */}
          <div className="k-grownend">
            {limit.rest && <ReadTile name={WORDS.unsaturated}>{limit.rest}</ReadTile>}
            {!day && !sourced && what}
          </div>
        </div>
      )}
      {sourced && (
        <div className="k-grownline">
          <SourceTiles from={from} oneLine onShut={grown.shut} />
          {!day && what}
        </div>
      )}
      {m && <MacroColumns m={m} />}
      {(asked || !small) && <AboutTiles of={of} title={title} whole={whole} />}
    </GrownPart>
  );
}

/** The picked measure's «cos'è», where its half has nothing else to say: all tiles, with its source, where the number says one (MOD-12). */
export function MeasureAbout({
  of,
  title,
  tone,
  whole,
  from,
}: {
  of: string;
  title: string;
  tone?: string;
  whole: boolean;
  from: NumberSource | undefined;
}) {
  if (!from?.word && !from?.choose)
    return <AboutTile of={of} title={title} whole={whole} {...(tone ? { tone } : {})} />;
  return (
    <GrownPart label={title}>
      <AboutTiles of={of} title={title} whole={whole} />
      {/* the measure stays open after a pick: its area is not one that grew for it */}
      <SourceTiles from={from} onShut={() => {}} />
    </GrownPart>
  );
}
