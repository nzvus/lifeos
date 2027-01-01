"use client";
/**
 * The day's timeline (V-01): the timed rows in order, the "now" line when
 * the day is today, and the rail's two modes (compact · times) switched by
 * the chip or by tapping any rail. Rows arrive as plain data; how each is
 * drawn (its actions) is the day's, through `row`. This component only
 * holds the mode.
 *
 * With `parts` (ledger UI-77, decided 30 Oct): the parts of the day as bands
 * of their sky that cut the rail, drawn when begun or holding something;
 * two hours or more with nothing as a thin «+» that fills it (`gap`), and one always
 * right after now, for what is to come today (W-283); the day's end closes a day already gone.
 *
 * With `sum` too («Oggi a livelli» step 4): a part that holds something closes on a tap of
 * its band, which then says how many entries and kcal and shows their icons. At first only
 * the part where now is (a day gone: the last one with something) is open. An entry whose hour he
 * changes (`moved`) opens the part it lands in: folded, it took the entry out of sight (W-251).
 */
import { useLayoutEffect, useState, type ReactNode } from "react";
import {
  DayPart,
  EmptyTime,
  F,
  Glyph,
  type BoxEntry,
  type DayPartName,
  type GlyphOf,
  Key,
  OnRail,
} from "@lifeos/kit";

export type Part = { name: DayPartName; from: number; to: number };
const GAP_MIN = 120;

export function Timeline<R extends BoxEntry & { minute: number; id?: string }>({
  rows,
  now,
  row,
  parts,
  gone = false,
  end,
  gap,
  sum,
  lead,
  moved = null,
}: {
  rows: R[];
  /** The current minute of the logical day, when the day is today. */
  now: { minute: number; label: string } | null;
  row: (r: R, mode: "compact" | "times", onRail: () => void) => ReactNode;
  parts?: Part[];
  /** The day is over: every part is drawn, the end band closes it. */
  gone?: boolean;
  /** The day's last minute (the boundary of the next one), for the end band. */
  end?: number;
  /** What fills a stretch with nothing, put at this minute: the add opened in place under it
   *  (Q-58 (a)). */
  gap?: (at: number) => { what: string; panel: (shut: () => void) => ReactNode };
  /** A closed part's words («3 voci · 1.016 kcal») and icons, from its rows. */
  sum?: (rows: R[]) => { text: string; icons: GlyphOf[] };
  /** What shares the first line with «Orari» (the day's filters): one line, not two. */
  lead?: ReactNode;
  /** The entry (its id) whose hour he changed last: the part it is in opens. */
  moved?: string | null;
}) {
  const [times, setTimes] = useState(false);
  // Parts he opened or closed; the others follow `firstOpen`.
  const [flip, setFlip] = useState<Record<string, boolean>>({});
  // The empty time whose add is open in place (one at a time).
  const [adding, setAdding] = useState<string | null>(null);
  const at = moved === null ? undefined : rows.find((r) => r.id === moved)?.minute;
  const landed =
    at === undefined ? undefined : parts?.find((p) => at >= p.from && at < p.to)?.name;
  // before it is painted, once a move: he can fold the part again
  useLayoutEffect(() => {
    if (landed) setFlip((f) => ({ ...f, [landed]: true }));
  }, [landed, at]);
  const toggle = () => setTimes(!times);
  const mode = times ? "times" : "compact";
  const line = now && <OnRail as="now" key="now" label={now.label} />;
  // The filters and «Orari» on one line (his 19 Nov «i filtri sono spaziati male rispetto a
  // sopra»: «Orari» stood alone on a second line); «Orari» keeps the line's end.
  const chip = (
    <OnRail as="head">
      {lead}
      <Key rank="chip" onPress={toggle} on={times}>
        <Glyph of={{ ui: "time" }} size="s" />
        {times ? "Compatta" : "Orari"}
      </Key>
    </OnRail>
  );
  if (!parts) {
    const nowAt = now ? rows.findIndex((r) => r.minute > now.minute) : -1;
    return (
      <>
        {chip}
        {rows.map((r, i) => (
          <OnRail as="entry" key={r.id ?? i}>
            {i === nowAt && line}
            {row(r, mode, toggle)}
          </OnRail>
        ))}
        {now && nowAt === -1 && line}
      </>
    );
  }
  const out: ReactNode[] = [];
  let last: number | null = null;
  let nowDrawn = false;
  const empty = (from: number, to: number, key: string) => {
    if (to - from >= GAP_MIN)
      plus(from + Math.round((to - from) / 2), F.hm(to - from) + " senza niente", key);
  };
  const plus = (at: number, label: string, key: string) => {
    if (!gap) return;
    const g = gap(at);
    const open = adding === key;
    out.push(
      <EmptyTime
        key={key}
        label={label}
        what={g.what}
        open={open}
        onOpen={() => setAdding(open ? null : key)}
      />,
    );
    if (open) out.push(<div key={key + ":add"}>{g.panel(() => setAdding(null))}</div>);
  };
  /** The now line, and the «+» of what is still to come: halfway to the next thing or the part's
   *  end, on five minutes, so always after now: it is planned, its hour changed where it lands. */
  const nowLine = (to: number) => {
    out.push(line);
    nowDrawn = true;
    const at = Math.ceil((now!.minute + to) / 10) * 5;
    plus(at, "Più tardi oggi, " + F.time(at % 1440), "later");
  };
  // Parts already passed with nothing in them, one after the other, make one band.
  let blank: Part[] = [];
  const flush = () => {
    if (blank.length === 0) return;
    const first = blank[0]!;
    const lastPart = blank[blank.length - 1]!;
    out.push(
      <DayPart
        key={"p" + first.name}
        name={first.name}
        {...(blank.length > 1 ? { label: first.name + " – " + lastPart.name } : {})}
        when={blank.length > 1 ? "" : "dalle " + F.time(first.from)}
        empty
      />,
    );
    blank = [];
  };
  // A day to come (not gone, no now): planned here, so every part shows, an empty one as a
  // gap that offers what is missing («+ Pranzo»), and every part starts open (PAT-97, O7).
  const ahead = !gone && now === null;
  const holds = (p: Part) => rows.some((r) => r.minute >= p.from && r.minute < p.to);
  const firstOpen =
    (now &&
      parts.find((p) => now.minute >= p.from && now.minute < p.to && holds(p))?.name) ??
    [...parts].reverse().find(holds)?.name;
  for (const p of parts) {
    const mine = rows.filter((r) => r.minute >= p.from && r.minute < p.to);
    const begun = gone || ahead || (now !== null && now.minute >= p.from);
    if (!begun && mine.length === 0) continue;
    const passed = gone || (now !== null && now.minute >= p.to);
    if (mine.length === 0 && passed) {
      blank.push(p);
      continue;
    }
    flush();
    const closes = sum !== undefined && mine.length > 0;
    const isOpen = !closes || (flip[p.name] ?? (ahead || p.name === firstOpen));
    const said = closes && !isOpen ? sum(mine) : null;
    out.push(
      <DayPart
        key={"p" + p.name}
        name={p.name}
        when={"dalle " + F.time(p.from)}
        {...(closes
          ? {
              open: isOpen,
              onToggle: () => setFlip((f) => ({ ...f, [p.name]: !isOpen })),
              ...(said ? { summary: said.text, icons: said.icons } : {}),
            }
          : {})}
      />,
    );
    if (ahead && mine.length === 0) empty(p.from, p.to, "ga" + p.name);
    if (!isOpen) {
      // Closed: its entries wait behind the band; now, if it is here, is not drawn below it.
      last = mine[mine.length - 1]!.minute;
      if (now && now.minute >= p.from && now.minute < p.to) nowDrawn = true;
      continue;
    }
    mine.forEach((r, i) => {
      if (last !== null && (now === null || r.minute <= now.minute))
        empty(last, r.minute, "g" + p.name + i);
      if (!nowDrawn && now && r.minute > now.minute) nowLine(r.minute);
      out.push(
        // its own, not its place: one that lands above never takes off a field being typed (W-279)
        <OnRail as="entry" key={"r" + (r.id ?? p.name + i)}>
          {row(r, mode, toggle)}
        </OnRail>,
      );
      last = r.minute;
    });
    // Up to now, inside the part where now is: the time passed since the last thing.
    if (now && !nowDrawn && now.minute >= p.from && now.minute < p.to) {
      if (last !== null) empty(last, now.minute, "gn" + p.name);
      nowLine(p.to);
    }
  }
  flush();
  if (now && !nowDrawn) out.push(line);
  if (gone && end !== undefined)
    out.push(<DayPart key="end" name="Fine giornata" when={"alle " + F.time(end)} />);
  return (
    <>
      {chip}
      {out}
    </>
  );
}
