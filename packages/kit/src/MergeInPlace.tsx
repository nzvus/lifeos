"use client";
/**
 * MergeInPlace (PAT-18, PAT-100, rule 05: no pop-up; his «yc» on Q-381 (a), 5 Dec): «Unisci» on a
 * box opens, under its actions row, the add tile of the other things of its type (PAT-109), each
 * the caller's own closed box. One picked: it stays on top, what moves is said as tiles (the
 * caller's `preview`, rule 04), then «Non si può annullare.» and «Scegli un altro» · «Unisci».
 * The box is the one kept; the one picked goes into it. The kit knows no type: results, sentences
 * and calls are the caller's. Replaces `MergeSheet` wherever a box holds the verb.
 */
import { AddTile, type AddResult } from "./AddTile";
import { Banner } from "./Banner";
import { InfoTile } from "./InfoTile";
import { useMergeSteps, type MergeSteps } from "./merge-steps";
import { WORDS } from "./words";

/** One of `candidates` picked in place, under the box's actions row: the add tile, nothing after it. */
export function PickInPlace<T extends AddResult>({
  candidates,
  add,
  search,
  onPick,
  onClose,
}: {
  candidates: readonly T[];
  /** What a pick does: the verb's word. */
  add: string;
  search: string;
  onPick: (picked: T) => void;
  onClose: () => void;
}) {
  return (
    <div className="k-mergein">
      <AddTile
        results={candidates}
        onPick={onPick}
        onClose={onClose}
        words={{ add, search, name: search, close: WORDS.close, none: WORDS.noMatch }}
      />
    </div>
  );
}

export function MergeInPlace<T extends AddResult>({
  candidates,
  search,
  preview,
  onConfirm,
  onClose,
  initial,
}: {
  /** The others it may be merged with, each its closed box (`node`). */
  candidates: readonly T[];
  /** The search's words: «Cerca un cibo». */
  search: string;
} & MergeSteps<T>) {
  const { other, lines, busy, error, back, pick, confirm } = useMergeSteps({
    preview,
    onConfirm,
    onClose,
    ...(initial ? { initial } : {}),
  });
  if (!other)
    return (
      <PickInPlace
        candidates={candidates}
        add={WORDS.verbs.merge}
        search={search}
        onPick={(o) => void pick(o)}
        onClose={onClose}
      />
    );
  return (
    <div
      className="k-stack g1 k-mergein"
      aria-label={WORDS.verbs.merge + " " + other.name}
    >
      {other.node}
      {error && <Banner text={error} />}
      {lines === null ? (
        <div className="k-skel" aria-busy="true" />
      ) : (
        <>
          {lines.map((l) => (
            <InfoTile key={l} text={l} />
          ))}
          <InfoTile text={WORDS.merge.once} doubt />
        </>
      )}
      <div className="k-hrow k-mergefoot">
        <button type="button" className="k-btn secondary" onClick={back}>
          {WORDS.merge.other}
        </button>
        <button
          type="button"
          className="k-btn primary danger"
          aria-busy={busy || undefined}
          disabled={busy || lines === null}
          onClick={() => void confirm()}
        >
          {WORDS.verbs.merge}
        </button>
      </div>
    </div>
  );
}
