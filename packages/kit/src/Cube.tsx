"use client";
/**
 * Cube (PAT-106; his §284 «olap», Q-43 (a)): an activity's tile whose surface is the instrument,
 * cut by pivot chips over its measures × dimensions — the sets in order, per part (an esercizio),
 * per group (a muscle) against its week's band, over time, and against the last time. A tap on a
 * part or a group lights it in every cut (A4); the first cut is the one that says most today.
 * The kit knows no type (PAT-81): parts, groups, words and numbers come from the caller.
 */
import { useState, type CSSProperties, type ReactNode } from "react";
import { curve } from "./curve";
import { F } from "./format";

export type CubeSet = {
  /** Load × reps (or seconds, or metres): the bar's length. */
  work: number;
  /** As written («8 × 60 kg»). */
  label: string;
  warmup?: boolean;
  planned?: boolean;
  /** Over the part's record before today: a notch. */
  record?: boolean;
  /** The rest before it, seconds: the gap. */
  restS?: number | null;
};

export type CubePart = {
  key: string;
  name: string;
  /** Its groups (muscles), the main one first. */
  groups: string[];
  sets: CubeSet[];
  /** The same part's sets the last time, in order: the ghosts. */
  last: CubeSet[];
  /** Its measure over time (e1RM), oldest first, today last when done. */
  over: number[];
  /** Today's best against the best before («+2,1 kg», «record»). */
  best?: { value: string; record: boolean };
};

export type CubeGroup = { name: string; sets: number; band: [number, number] };

export type CubeData = {
  parts: CubePart[];
  groups: CubeGroup[];
  words: {
    sets: string;
    parts: string;
    groups: string;
    time: string;
    compare: string;
    /** The time cut's caption («e1RM, 12 settimane»). */
    timeCap: string;
    /** The compare cut's caption («volume rispetto all'ultima volta»). */
    compareCap: string;
    /** «serie in 7 giorni». */
    weekCap: string;
  };
};

type Cut = "sets" | "parts" | "groups" | "time" | "compare";
const CUTS: Cut[] = ["sets", "parts", "groups", "time", "compare"];
const sum = (s: CubeSet[]) => s.filter((x) => !x.warmup).reduce((a, x) => a + x.work, 0);

/** The cut that says most today: a record → per part; a group under its band → per group. */
export function firstCut(d: CubeData): Cut {
  if (d.parts.some((p) => p.best?.record)) return "parts";
  if (d.groups.some((g) => g.sets < g.band[0])) return "groups";
  return "sets";
}

export function Cube({ d }: { d: CubeData }) {
  const [cut, setCut] = useState<Cut>(() => firstCut(d));
  const [lit, setLit] = useState<string | null>(null);
  const pick = (k: string) => setLit((x) => (x === k ? null : k));
  const on = (p: CubePart) => lit === null || lit === p.key || p.groups.includes(lit);
  const max = Math.max(
    1,
    ...d.parts.flatMap((p) => [...p.sets, ...p.last].map((s) => s.work)),
  );
  return (
    <div className="k-cube">
      <div className="k-hrow k-cubecuts" role="group">
        {CUTS.map((c) => (
          <button
            key={c}
            type="button"
            className="k-chip"
            aria-pressed={cut === c}
            onClick={() => setCut(c)}
          >
            {d.words[c]}
          </button>
        ))}
      </div>
      {cut === "sets" && (
        // each set a column on the activity's order, the last time a ghost behind it, the rest
        // before it the gap, a notch at a record; a part's columns side by side
        <div className="k-cubesets" role="img" aria-label={d.words.sets}>
          {d.parts.map((p) => (
            <button
              key={p.key}
              type="button"
              className={"k-cubepart" + (on(p) ? "" : " dim")}
              aria-label={p.name + ": " + p.sets.map((s) => s.label).join(", ")}
              onClick={() => pick(p.key)}
            >
              {p.sets.map((s, i) => (
                <span
                  key={i}
                  className="col"
                  style={
                    { "--gap": Math.min(6, (s.restS ?? 60) / 40) + "px" } as CSSProperties
                  }
                >
                  {p.last[i] && (
                    <span
                      className="ghost"
                      style={{ height: (p.last[i]!.work / max) * 100 + "%" }}
                    />
                  )}
                  <span
                    className={
                      "bar" +
                      (s.warmup ? " warm" : "") +
                      (s.planned ? " planned" : "") +
                      (s.record ? " record" : "")
                    }
                    style={{ height: Math.max(4, (s.work / max) * 100) + "%" }}
                  />
                </span>
              ))}
            </button>
          ))}
        </div>
      )}
      {cut === "sets" &&
        (() => {
          // the part tapped: its sets as tiles, each with the rest before it (his «le singole serie
          // e ripetizioni»), in the same sideways row as every other tile row
          const p = d.parts.find((x) => x.key === lit);
          return p ? (
            <div className="k-hrow k-cubepick" role="group" aria-label={p.name}>
              <span className="nm">{p.name}</span>
              {p.sets.map((s, i) => (
                <span
                  key={i}
                  className={
                    "k-cubeset" + (s.warmup ? " warm" : "") + (s.record ? " record" : "")
                  }
                >
                  <b>{s.label}</b>
                  {s.restS != null && s.restS > 0 && (
                    <span>{F.clock(Math.round(s.restS))}</span>
                  )}
                </span>
              ))}
            </div>
          ) : null;
        })()}
      {cut === "parts" && (
        <div className="k-cuberows">
          {d.parts.map((p) => (
            <button
              key={p.key}
              type="button"
              className={"k-cuberow" + (on(p) ? "" : " dim")}
              onClick={() => pick(p.key)}
            >
              <span className="nm">{p.name}</span>
              <span className="mini">
                {p.sets
                  .filter((s) => !s.warmup)
                  .map((s, i) => (
                    <i
                      key={i}
                      style={{ height: Math.max(10, (s.work / max) * 100) + "%" }}
                    />
                  ))}
              </span>
              <b className={"v" + (p.best?.record ? " record" : "")}>
                {p.best?.value ?? "—"}
              </b>
            </button>
          ))}
        </div>
      )}
      {cut === "groups" && (
        // each group's sets in the week against its band; the lit part's groups stay lit
        <div className="k-cuberows">
          <span className="k-cap">{d.words.weekCap}</span>
          {d.groups.map((g) => {
            const top = Math.max(g.band[1] * 1.25, g.sets);
            const state =
              g.sets < g.band[0] ? " low" : g.sets > g.band[1] ? " high" : " ok";
            const isOn =
              lit === null ||
              lit === g.name ||
              d.parts.some((p) => p.key === lit && p.groups.includes(g.name));
            return (
              <button
                key={g.name}
                type="button"
                className={"k-cuberow" + (isOn ? "" : " dim")}
                onClick={() => pick(g.name)}
              >
                <span className="nm">{g.name}</span>
                <span className="track">
                  <span
                    className="band"
                    style={{
                      left: (g.band[0] / top) * 100 + "%",
                      width: ((g.band[1] - g.band[0]) / top) * 100 + "%",
                    }}
                  />
                  <span
                    className={"fill" + state}
                    style={{ width: (g.sets / top) * 100 + "%" }}
                  />
                </span>
                <b className="v">{g.sets}</b>
              </button>
            );
          })}
        </div>
      )}
      {cut === "time" && (
        // small multiples: each part's measure over time, its change since the first point
        <div className="k-cuberows">
          <span className="k-cap">{d.words.timeCap}</span>
          {d.parts
            .filter((p) => p.over.length > 1)
            .map((p) => {
              const lo = Math.min(...p.over);
              const hi = Math.max(...p.over);
              const y = (v: number) => 90 - ((v - lo) / Math.max(hi - lo, 1e-9)) * 80;
              const pts = p.over.map(
                (v, i) => [(i / (p.over.length - 1)) * 100, y(v)] as [number, number],
              );
              const ch = (p.over.at(-1)! - p.over[0]!) / p.over[0]!;
              return (
                <ChangeRow key={p.key} p={p} ch={ch} on={on(p)} pick={pick}>
                  <svg className="spark" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d={curve(pts)} />
                  </svg>
                </ChangeRow>
              );
            })}
        </div>
      )}
      {cut === "compare" && (
        // each part's work against the last time, around zero
        <div className="k-cuberows">
          <span className="k-cap">{d.words.compareCap}</span>
          {d.parts
            .filter((p) => p.last.length > 0)
            .map((p) => {
              const was = sum(p.last);
              const ch = was > 0 ? (sum(p.sets) - was) / was : 0;
              const w = Math.min(50, Math.abs(ch) * 100);
              return (
                <ChangeRow key={p.key} p={p} ch={ch} on={on(p)} pick={pick}>
                  <span className="track mid">
                    <span
                      className={"fill" + (ch >= 0 ? " up" : " down")}
                      style={
                        ch >= 0
                          ? { left: "50%", width: w + "%" }
                          : { right: "50%", width: w + "%" }
                      }
                    />
                  </span>
                </ChangeRow>
              );
            })}
        </div>
      )}
    </div>
  );
}

/** A part's row with its drawing and its change in % (the time and compare cuts). */
function ChangeRow({
  p,
  ch,
  on,
  pick,
  children,
}: {
  p: CubePart;
  ch: number;
  on: boolean;
  pick: (k: string) => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={"k-cuberow" + (on ? "" : " dim")}
      onClick={() => pick(p.key)}
    >
      <span className="nm">{p.name}</span>
      {children}
      <b className={"v" + (ch > 0.005 ? " up" : ch < -0.005 ? " down" : "")}>
        {F.signed(Math.round(ch * 100), "%")}
      </b>
    </button>
  );
}
