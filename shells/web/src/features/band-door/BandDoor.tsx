"use client";
/**
 * The trial `/prova-banda` (W-233; the study P-120 part 5, step 2): a file chosen once, opened
 * again by the page alone at each load. It says what happened and keeps the list of openings on
 * this phone; it sends nothing. Kit pieces only. Deleted when the trial is over.
 */
import { useEffect, useRef, useState } from "react";
import { Box, F, InfoTile, List } from "@lifeos/kit";
import { bandDoor as W } from "@/i18n/band-door";
import {
  APART_MS,
  dayOf,
  isFresh,
  verdictOf,
  withOpening,
  type Opening,
  type Outcome,
} from "./openings";
import * as phone from "./phone";

type Trouble = Exclude<keyof typeof W.trouble, "other"> | { other: string };
type Now =
  | { is: "busy" }
  | { is: "first"; trouble?: Trouble }
  | { is: "asks" }
  /** `pick`: only another choice helps; else the same file is read again. */
  | { is: "trouble"; trouble: Trouble; pick: boolean }
  | { is: "read"; o: Opening; modified: number; note: string | null };

const wordsOf = (t: Trouble) =>
  typeof t === "string" ? W.trouble[t] : W.trouble.other(t.other);

/** The browser's refusal as one of the page's sentences: its name, never the file's. */
function troubleOf(e: unknown): Trouble {
  const name = e instanceof Error || e instanceof DOMException ? e.name : "?";
  if (name === "AbortError") return "closed";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError") return "gone";
  if (name === "NotReadableError") return "unreadable";
  return { other: name };
}

const clock = (at: number) => {
  const d = new Date(at);
  return F.DayShort(dayOf(at)) + " · " + F.time(d.getHours() * 60 + d.getMinutes());
};
const took = (ms: number) => F.num(Math.max(1, Math.round(ms)), "ms");

export function BandDoor() {
  const [now, setNow] = useState<Now>({ is: "busy" });
  const [list, setList] = useState<readonly Opening[]>([]);
  const file = useRef<phone.FileDoor | null>(null);
  const started = useRef(false);
  // how this load came to the file: a choice read again is still the choice
  const how = useRef<"chosen" | "silent">("silent");

  /** Lists this opening: as it stands in the list, or null when it does not count. */
  async function note(o: Opening, kept: boolean) {
    const was = await phone.keptOpenings();
    const next = withOpening(was, o, kept);
    if (next !== was) await phone.keepOpenings(next);
    setList(next);
    return next !== was ? next.at(-1)! : null;
  }

  const opening = (outcome: Outcome, more: Partial<Opening> = {}): Opening => ({
    at: Date.now(),
    load: performance.timeOrigin,
    outcome,
    ms: null,
    mark: null,
    fresh: null,
    app: phone.inApp(),
    ...more,
  });

  /** Reads the file and says how it went; `kept`: the page came back, it was not loaded. */
  async function read(f: phone.FileDoor, outcome: "chosen" | "silent", kept: boolean) {
    const from = performance.now();
    let got: phone.ReadFile;
    try {
      got = await phone.openWhole(f);
    } catch (e) {
      const trouble = troubleOf(e);
      // changed while it was read: the file is there, so the door works; read it again
      const busy = trouble === "unreadable";
      await note(opening(busy ? "cut" : "failed"), kept);
      return setNow({ is: "trouble", trouble, pick: !busy });
    }
    const ms = performance.now() - from;
    const { check, modified } = got;
    if (!check.ok) {
      if (check.why === "foreign" && outcome === "chosen")
        return setNow({ is: "first", trouble: "foreign" });
      if (outcome === "chosen") await phone.keepFile(f);
      await note(opening("cut", { ms }), kept);
      return setNow({
        is: "trouble",
        trouble: check.why,
        pick: check.why === "foreign",
      });
    }
    if (outcome === "chosen") await phone.keepFile(f);
    const o = opening(outcome, {
      ms,
      mark: check.mark,
      fresh: isFresh(
        await phone.keptOpenings(),
        kept ? null : performance.timeOrigin,
        check.mark,
      ),
    });
    const listed = await note(o, kept);
    const why = listed ? null : kept ? W.stayed : W.soon;
    setNow({ is: "read", o: listed ?? o, modified, note: why });
  }

  /** What stops the page itself (its store refused): said, never a dead page. */
  const guarded = (run: () => Promise<void>) =>
    run().catch(() => setNow({ is: "first", trouble: "store" }));

  /** The page alone: no tap. */
  async function start(kept: boolean) {
    setList(await phone.keptOpenings());
    if (!phone.canPick()) return setNow({ is: "trouble", trouble: "noApi", pick: false });
    const f = await phone.keptFile();
    if (!f) return setNow({ is: "first" });
    file.current = f;
    if (await phone.allowed(f)) return read(f, kept ? "silent" : how.current, kept);
    await note(opening("asked"), kept);
    setNow({ is: "asks" });
  }

  useEffect(() => {
    // once a load, also where React runs an effect twice
    if (!started.current) {
      started.current = true;
      void guarded(() => start(false));
    }
    let left = 0;
    const seen = () => {
      if (document.visibilityState === "hidden") left = Date.now();
      else if (left && Date.now() - left >= APART_MS) void guarded(() => start(true));
    };
    document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, []);

  const pick = () =>
    guarded(async () => {
      let f: phone.FileDoor;
      try {
        f = await phone.pickFile();
      } catch (e) {
        const trouble = troubleOf(e);
        return setNow((n) =>
          n.is === "trouble" ? { ...n, trouble } : { is: "first", trouble },
        );
      }
      how.current = "chosen";
      setNow({ is: "busy" });
      await read(f, "chosen", false);
    });

  const allow = () =>
    guarded(async () => {
      const f = file.current!;
      const yes = await phone.askAgain(f).catch(() => false);
      // after a few no's Chrome stops asking: choosing the file again always works
      if (!yes) return setNow({ is: "trouble", trouble: "denied", pick: true });
      setNow({ is: "busy" });
      await read(f, "silent", false);
    });

  const again = () =>
    guarded(async () => {
      setNow({ is: "busy" });
      await start(false);
    });

  const v = verdictOf(list);
  return (
    <>
      <section className="k-section g2" aria-label={W.now} aria-live="polite">
        <h2>{W.now}</h2>
        {now.is === "busy" && <InfoTile text={W.reading} />}
        {(now.is === "first" || now.is === "asks") && (
          <>
            {now.is === "first" && now.trouble && (
              <InfoTile doubt text={wordsOf(now.trouble)} />
            )}
            <InfoTile text={now.is === "asks" ? W.asks : W.first} />
            <Key
              label={now.is === "asks" ? W.allow : W.pick}
              onTap={now.is === "asks" ? allow : pick}
            />
          </>
        )}
        {now.is === "trouble" && (
          <>
            <InfoTile doubt text={wordsOf(now.trouble)} />
            {now.trouble !== "noApi" && (
              <Key
                label={now.pick ? W.pickAgain : W.retry}
                onTap={now.pick ? pick : again}
              />
            )}
          </>
        )}
        {now.is === "read" && (
          <>
            {now.note && <InfoTile text={now.note} />}
            <Row ui="save" title={W.facts.file} value={clock(now.modified)} />
            <Row ui="time" title={W.facts.read} value={took(now.o.ms ?? 0)} />
            <Row
              ui="refresh"
              title={W.facts.content}
              value={
                now.o.fresh === null
                  ? W.facts.firstTime
                  : now.o.fresh
                    ? W.facts.fresh
                    : W.facts.same
              }
            />
            <Row ui="lock" title={W.facts.permission} value={W.outcome[now.o.outcome]} />
          </>
        )}
        {now.is !== "busy" && (
          <Row
            ui="settings"
            title={phone.inApp() ? W.facts.whereApp : W.facts.whereTab}
            value={phone.chromeVersion() ?? W.facts.whereOther}
          />
        )}
      </section>
      {list.length > 0 && (
        <section className="k-section g2" aria-label={W.list}>
          <h2>{W.list}</h2>
          <List label={W.list}>
            {list.map((o) => (
              <Row
                key={o.at}
                ui="time"
                title={clock(o.at)}
                value={o.ms === null ? "—" : took(o.ms)}
                meta={[
                  o.app ? W.inApp : W.inTab,
                  W.outcome[o.outcome],
                  ...(o.fresh === null
                    ? []
                    : [o.fresh ? W.content.fresh : W.content.same]),
                ].join(" · ")}
              />
            ))}
          </List>
          <InfoTile
            title={W.verdict}
            doubt={v.is === "no"}
            text={
              v.is === "wait"
                ? W.wait(v.left, v.otherDay)
                : v.is === "no"
                  ? W.no(v.asked, v.failed, v.of)
                  : W.yes + (v.slow ? W.slow : "") + (v.stale ? W.stale : "") + "."
            }
          />
        </section>
      )}
    </>
  );
}

function Key({ label, onTap }: { label: string; onTap: () => Promise<void> }) {
  return (
    <div className="k-line">
      <button type="button" className="k-btn act do k-grow" onClick={() => void onTap()}>
        {label}
      </button>
    </div>
  );
}

function Row({
  ui,
  title,
  value,
  meta,
}: {
  /** Its icon, a control's of the registry. */
  ui: string;
  title: string;
  value: string;
  meta?: string;
}) {
  return (
    // the head in tiles and what it adds a tile under it, as in Impostazioni (VIS-111)
    <Box
      density="row"
      rail={false}
      bands
      drawing={false}
      entry={{ fam: "settings", of: { ui }, title, value }}
    >
      {meta && (
        <div className="k-zones">
          <InfoTile text={meta} />
        </div>
      )}
    </Box>
  );
}
