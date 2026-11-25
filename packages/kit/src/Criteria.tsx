/**
 * Criteria (VIS-43, PAT-51): a voto opened. His pick of 19 Nov, C «punti», drawn with the
 * macros' grammar (VIS-50/52; his words: «lo stesso criterio per colori e range e forme che
 * usiamo nei macro»): one bar of 100 points, a stretch per criterion as wide as its weight, in
 * the criterion's own colour, filled as far as it scored; what it did not reach hatched; under
 * each stretch its zones (under 40 · 40–70 · over 70) and the tip in its zone's colour; a voto
 * still planned drawn hatched (VIS-22). Under the bar only the criteria that lost points get a
 * row, the costliest first; the full ones share one line, so all of it is in view, condensed
 * (his: «condensare l'informazione ma mostrarla anche interamente»). Then what does not count and
 * why, the hint, «Come valutiamo ›». The band is always also a mark (● ◐ ○), never colour alone.
 */
import type { CSSProperties } from "react";
import { Condensed } from "./Condensed";
import { FitLine } from "./FitLine";
import { Glyph } from "./Glyph";
import { Verdict } from "./Verdict";
import type { HeatLevel } from "./nutrient-rows";
import { F, MET, PART } from "./format";
import { WORDS } from "./words";

export type CriteriaData = {
  value: number | null;
  parts: {
    name: string;
    /** Its key in the model (a criterion's, «density»), for the filter between strumenti. */
    key?: string;
    /** A short name for its tile (§189: «densità»). */
    short?: string;
    score: number;
    weight: number;
    /** Each part's share of this criterion's input, by the part's key (MOD-61, VIS-107). */
    split?: Record<string, number>;
    /** What «Come valutiamo» says of it, shown under it when picked (his §195). */
    why?: string;
    /** What it is judged against, in words («rispetto alla tua media…»; MOD-43, his §298). */
    against?: string;
    /** The same as kinds (MOD-43 `Reference`): drawn as a small mark on the tile (§299 (d)). */
    refs?: readonly string[];
    /** His usual range on this criterion, 0–1 (a history reference's band, §300 «bar»). */
    refBand?: readonly [number, number];
    /** What the moment still allows by now, 0–1 (a context reference's «by now», §300). */
    refNow?: number;
  }[];
  /** Criteria that do not count here, each with why: «valore (manca il prezzo)». */
  missing: string[];
  /** Its «Come valutiamo» page, the model's criteria and their sources. */
  how?: string;
};

/** Six identity colours, in the model's order (the muscles' palette, checked for contrast on
 *  dark); a seventh criterion starts again. */
const CRIT = 6;
const pct = (x: number) => Math.round(x * 100);
const band = (v: number) =>
  v >= MET ? "var(--heat-good)" : v >= PART ? "var(--heat-fair)" : "var(--heat-bad)";
const id = (i: number) => ({ "--id": `var(--crit-${i})` }) as CSSProperties;

/** «valore (manca il prezzo)» → its name and its reason. */
const why = (m: string): [string, string] => {
  const i = m.indexOf(" (");
  return i < 0 ? [m, ""] : [m.slice(0, i), m.slice(i + 2).replace(/\)$/, "")];
};

function Mark({ v }: { v: number }) {
  const j = F.judge(v);
  return <span className={j.cls} role="img" aria-label={j.aria} />;
}

export function Criteria({
  data,
  planned = false,
  howInRow = false,
}: {
  data: CriteriaData;
  planned?: boolean;
  /** Its box draws «Come valutiamo» as «?» in the actions row (PlanBox, §167): no link here. */
  howInRow?: boolean;
}) {
  const parts = data.parts.map((q, i) => ({
    ...q,
    i: (i % CRIT) + 1,
    v: pct(q.score),
    max: q.weight * 100,
    got: q.weight * q.score * 100,
  }));
  const lost = parts
    .filter((q) => q.max - q.got >= 0.5)
    .sort((a, b) => b.max - b.got - (a.max - a.got));
  const full = parts.filter((q) => q.max - q.got < 0.5);
  // One state per model, so every meal's voto opens alike (VIS-70).
  const key = parts.map((q) => q.name).join("|");
  const row = (q: (typeof parts)[number]) => (
    <li key={q.name}>
      <span className="k-cid" style={id(q.i)} aria-hidden="true" />
      <Mark v={q.v} />
      <span className="nm">{q.name}</span>
      <span className="k-help">
        {F.n(q.got, 0)} su {F.n(q.max, 0)}
      </span>
      <b className="k-num">{q.max - q.got >= 0.5 ? "−" + F.n(q.max - q.got, 0) : "✓"}</b>
    </li>
  );
  return (
    <div className={"k-parts k-critview" + (planned ? " planned" : "")}>
      <div
        className="k-cpts"
        role="img"
        aria-label={`${data.value ?? "—"} punti su 100${planned ? ", previsto" : ""}`}
      >
        {parts.map((q) => (
          <span
            key={q.name}
            className="seg"
            style={
              {
                ...id(q.i),
                flexGrow: q.weight,
                "--v": q.v + "%",
                "--band": band(q.v),
              } as CSSProperties
            }
          >
            <span className="bar">
              <span className="fill" />
            </span>
            <span className="zones" aria-hidden="true">
              <span className="z bad" />
              <span className="z fair" />
              <span className="z good" />
            </span>
            <span className="tip" aria-hidden="true" />
          </span>
        ))}
      </div>
      {lost.length > 0 && <ul className="k-clegend">{lost.map(row)}</ul>}
      {/* The full ones on one line, every name in view; open, their rows (PAT-40). */}
      {full.length > 0 && (
        <Condensed
          label={WORDS.scoreFull}
          remember={"voto.full." + key}
          names={full.map((q) => (
            <>
              <span className="k-cid" style={id(q.i)} aria-hidden="true" /> {q.name}
            </>
          ))}
        >
          <ul className="k-clegend">{full.map(row)}</ul>
        </Condensed>
      )}
      {/* What does not count: the names on one line, the reasons on open (his 19 Nov «anche i
          "Non contano" andrebbero condensati»). */}
      {data.missing.length > 0 && (
        <Condensed
          label={WORDS.scoreMissing}
          remember={"voto.missing." + key}
          names={data.missing.map((m) => why(m)[0])}
        >
          <ul className="k-clegend why">
            {data.missing.map((m) => {
              const [name, reason] = why(m);
              return (
                <li key={m}>
                  <span className="nm">{name}</span>
                  {reason && <span className="k-help">{reason}</span>}
                </li>
              );
            })}
          </ul>
        </Condensed>
      )}
      {data.how && !howInRow && (
        <a className="k-link" href={data.how}>
          {WORDS.scoreHow}
        </a>
      )}
    </div>
  );
}

/** How the criteria read beside the misure (his §181, §189, §191). */
export type CriteriaFilter = {
  /** The criteria lit (the rest dimmed); null: all. */
  lit: string[] | null;
  /** The criteria that take a whole row each, in order, under the total (§191). */
  wide: string[];
  /** The criterion picked (F3): in its own colour; the misure that feed it widen too. */
  picked: string | null;
  /** The part lit (an ingredient touched, A4): its pieces stay, the others dim. */
  part?: string | null;
  onPick: (key: string) => void;
};

/** A reference's mark (MOD-43; his «yc» on §299 (d)): a rule, his data, his average, the
 *  moment, his word, another voto. Its words come with the pick and in the tile's label. */
const REF_ICON: Record<string, string> = {
  fixed: "ruler-measure",
  personal: "user",
  history: "trending-up",
  context: "clock",
  self: "mood-smile",
  voto: "star",
};
/** The bar's reference drawn on it («bar» look, §300): each mark only where its data is. */
function RefMarks({
  refs,
  v,
  band,
  now,
}: {
  refs: readonly string[];
  v: number;
  band?: readonly [number, number] | undefined;
  now?: number | undefined;
}) {
  const at = (x: number) => ({ left: x + "%" });
  return (
    <>
      {refs.includes("fixed") && (
        <>
          <i className="k-rtick" style={at(PART)} />
          <i className="k-rtick" style={at(MET)} />
        </>
      )}
      {refs.includes("history") && band && (
        <i
          className="k-rband"
          style={{ left: pct(band[0]) + "%", width: pct(band[1] - band[0]) + "%" }}
        />
      )}
      {refs.includes("context") && now !== undefined && pct(now) > v && (
        <i className="k-rnow" style={{ left: v + "%", width: pct(now) - v + "%" }} />
      )}
      {refs.includes("personal") && <i className="k-rpin" />}
    </>
  );
}

const TONES = [1, 0.75, 0.55, 0.38, 0.22];
/** The voto's band as the misure's arrows (§146): ≥ 70 two up, ≥ 40 one up, under it one down. */
const level = (v: number): HeatLevel => (v >= MET ? "good" : v >= PART ? "fair" : "bad");
/** More than this many tiles and the strip scrolls sideways (his §191). */
/** From this many criterion tiles (the missing ones counted), two rows (his §281). */
const TWO_ROWS = 6;

/**
 * The voto as tiles (his V-A, §189; §191), the misure's grammar: first its total — the number in
 * its band's colour and the 100-point bar, where the criteria's weights are seen — then the wide
 * criteria, each on its own row like a picked misura (name, points lost, arrows, its bar beside),
 * then the others as tiles in two rows of three: its short name, the points lost («−29», «✓»), its
 * arrows, under them its bar — always whole, filled as far as it scored, split by ingredient
 * (MOD-61 `split`) in the criterion's colour. Past six they scroll sideways; what does not count
 * comes last, dim tiles with «–», its reason on hover and for a screen reader.
 */
/**
 * How a tile shows its reference (his §300, proposals for his pick): «mark» a small icon before
 * the name; «edge» the icon in a corner tab and the tile's edge textured by the reference; «bar»
 * the bar itself draws what it is measured against (ruler ticks, his band, «by now», a pin);
 * «mix» (his §302: «una combinazione tra b e c… allineare e casellare») B's tab and edge, C's bar,
 * and the tile's contents on one grid.
 */
export type RefLook = "mark" | "edge" | "bar" | "mix";

export function CriteriaTiles({
  data,
  planned = false,
  filter,
  refLook = "mark",
}: {
  data: CriteriaData;
  planned?: boolean;
  filter?: CriteriaFilter;
  refLook?: RefLook;
}) {
  const parts = data.parts.map((q, i) => ({
    ...q,
    k: q.key ?? q.name,
    i: (i % CRIT) + 1,
    v: pct(q.score),
    max: q.weight * 100,
    got: q.weight * q.score * 100,
  }));
  const wide = filter?.wide ?? [];
  const state = (k: string) =>
    (filter?.picked === k ? " picked" : "") +
    (wide.includes(k) ? " wide" : "") +
    (filter?.lit && !filter.lit.includes(k) && filter.picked !== k ? " dim" : "");
  const tile = (q: (typeof parts)[number]) => {
    const lost = q.max - q.got;
    const pieces = q.split
      ? Object.entries(q.split)
          .filter(([, x]) => x > 0)
          .sort((a, b) => b[1] - a[1])
      : [];
    const sum = pieces.reduce((a, [, x]) => a + x, 0) || 1;
    const marks =
      q.refs && q.refs.length > 0 ? (
        <span className="k-crefs" aria-hidden="true">
          {q.refs.map((r) =>
            REF_ICON[r] ? <Glyph key={r} of={{ icon: REF_ICON[r] }} size="xs" /> : null,
          )}
        </span>
      ) : null;
    const name = wide.includes(q.k) ? q.name : (q.short ?? q.name);
    const points = <b className="k-num b3">{lost >= 0.5 ? "−" + F.n(lost, 0) : "✓"}</b>;
    const track = (
      <span className="k-track" aria-hidden="true">
        {pieces.length > 1 ? (
          pieces.map(([key, x], n) => (
            <span
              key={key}
              className="k-seg"
              style={{
                width: ((x / sum) * q.v).toFixed(1) + "%",
                opacity:
                  filter?.part && filter.part !== key
                    ? 0.18
                    : TONES[Math.min(TONES.length - 1, n)],
              }}
            />
          ))
        ) : (
          <span className="k-seg" style={{ width: q.v + "%" }} />
        )}
        {(refLook === "bar" || refLook === "mix") && (
          <RefMarks refs={q.refs ?? []} v={q.v} band={q.refBand} now={q.refNow} />
        )}
      </span>
    );
    return (
      <button
        key={q.k}
        type="button"
        className={
          "k-ctile" +
          (lost < 0.5 ? " full" : "") +
          state(q.k) +
          (q.refs?.length ? " look-" + refLook + " ref-" + q.refs.join(" ref-") : "")
        }
        style={id(q.i)}
        aria-pressed={filter?.picked === q.k}
        aria-label={
          `${q.name}: ${F.n(q.got, 0)} su ${F.n(q.max, 0)}` +
          (q.against ? ", " + q.against : "")
        }
        {...(filter ? { onClick: () => filter.onPick(q.k) } : {})}
      >
        {refLook === "mix" ? (
          // his §302: one grid for every tile — the tab flush in the corner and the name on the
          // first row; the points, the bar and the arrows in fixed columns under it, so a row of
          // tiles lines up; no taller than the old two rows
          <>
            <span className="k-cname">
              {marks}
              <span className="nm">{name}</span>
            </span>
            {points}
            {track}
            <Verdict level={level(q.v)} />
          </>
        ) : (
          <>
            <FitLine className="k-line g1">
              {marks}
              <span className="nm">{name}</span>
              {points}
              <Verdict level={level(q.v)} />
            </FitLine>
            {track}
          </>
        )}
      </button>
    );
  };
  const rest = parts.filter((q) => !wide.includes(q.k));
  const count = rest.length + data.missing.length;
  return (
    <div className={"k-critview k-ctiles-all" + (planned ? " planned" : "")}>
      <div className="k-ctotal">
        {data.value !== null && (
          <b className="k-num" style={{ color: band(data.value) }}>
            {data.value}
          </b>
        )}
        <div
          className="k-cpts"
          role="img"
          aria-label={`${data.value ?? "—"} punti su 100${planned ? ", previsto" : ""}`}
        >
          {parts.map((q) => (
            <span
              key={q.k}
              className={"seg" + state(q.k)}
              style={
                {
                  ...id(q.i),
                  flexGrow: q.weight,
                  "--v": q.v + "%",
                  "--band": band(q.v),
                } as CSSProperties
              }
            >
              <span className="bar">
                <span className="fill" />
              </span>
            </span>
          ))}
        </div>
      </div>
      {wide.flatMap((k) => {
        const q = parts.find((x) => x.k === k);
        if (!q) return [];
        // the picked one says what «Come valutiamo» says of it, in its colour (his §195)
        return filter?.picked === k && (q.why || q.against)
          ? [
              tile(q),
              <p key={k + ":why"} className="k-cwhy" style={id(q.i)}>
                {q.why}
                {q.against && <span className="k-cref">{q.against}</span>}
              </p>,
            ]
          : [tile(q)];
      })}
      {/* his §281: one row that scrolls sideways; two rows, scrolling as one, from 6 tiles on */}
      {/* keyed by the pick: a tile picked near the edge scrolled the row, and the row kept it
          after that tile left it (the first tile showed cut, §299 (c)); a new row starts at 0 */}
      <div
        key={"row:" + (filter?.picked ?? "")}
        className={"k-ctiles" + (count >= TWO_ROWS ? " two" : "")}
      >
        {rest.map(tile)}
        {data.missing.map((m) => {
          const [name, reason] = why(m);
          return (
            <span
              key={m}
              className="k-ctile none"
              title={reason}
              aria-label={name + (reason ? ": " + reason : "")}
            >
              <FitLine className="k-line g1">
                <span className="nm">{name}</span>
                <b className="k-num b3">–</b>
              </FitLine>
              <span className="k-track" aria-hidden="true" />
            </span>
          );
        })}
      </div>
    </div>
  );
}
