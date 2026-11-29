"use client";
/**
 * Adding in place (Q-58 (a); PAT-01, PAT-10, PAT-100; his 27 Nov: «odio il tasto + perché
 * richiede troppi caricamenti e troppe pagine. inoltre è brutto… ovviamente sempre tutto in
 * place»). No ⊕ and no sheet: a «+» tile where the thing will show (the day's head, an empty time
 * of the rail) opens the add right there, under it — the one search (`Find`, PAT-41), then the
 * rows ranked for that hour, «Tutti i tipi» folded. Its rows are read when it opens (W-10).
 * A second tap on the tile closes it; nothing at its end (VIS-110). A percorso's row — in the
 * search or under «Tutti i tipi» — logs its tragitto where he is (ACT-18, his W-16: «non è
 * veramente in place»): the day redraws under the panel, the toast says it with «Annulla».
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Box, F, Find, Glyph, useToast } from "@lifeos/kit";
import { add as W } from "@/i18n/add";
import { findTargets } from "./search";
import type { AddAct } from "./rank";
import type { AddActs, AddDoor, AddView } from "./view";

type Asked = Parameters<AddActs["view"]>[0];

/** The panel itself, under whatever opened it. */
export function AddPanel({ acts, asked }: { acts: AddActs; asked: Asked }) {
  const [view, setView] = useState<AddView | null>(null);
  const [typed, setTyped] = useState(false);
  const [busy, start] = useTransition();
  const { say, toast } = useToast();
  useEffect(() => {
    let live = true;
    void acts.view(asked).then((v) => live && setView(v));
    return () => {
      live = false;
    };
    // once per opening: the opener mounts it anew
  }, []);
  if (!view)
    return <div className="k-skel" aria-busy="true" aria-label={W.inPlace.loading} />;
  const { day, isToday } = view;
  const go = (href: string) => window.location.assign(href);
  /** A row that acts in place: the tragitto along a percorso, said with «Annulla». */
  const act = (a: AddAct, name: string) => {
    if (a.type !== "along") return;
    start(async () => {
      const id = await acts.trip(a.routeId, day, a.at ?? null).catch(() => null);
      if (id) say(name + " · " + W.inPlace.trip, () => acts.remove(id));
      else say(W.inPlace.failed);
    });
  };
  const door = (r: AddDoor) =>
    r.act ? (
      <button
        key={r.key}
        type="button"
        className="k-pick"
        disabled={busy}
        onClick={() => act(r.act, r.entry.title)}
      >
        <Box entry={r.entry} density="row" rail={false} />
      </button>
    ) : (
      <a key={r.key} href={r.href} className="k-plain">
        <Box entry={r.entry} density="row" rail={false} />
      </a>
    );
  return (
    <section className="k-stack g2 k-addhere" aria-label={W.inPlace.title}>
      <Find
        items={findTargets(view.targets)}
        idle={[]}
        label={W.search.label(view.targets.length)}
        hour={Math.floor(view.minute / 60)}
        autoFocus={false}
        onQuery={(q) => setTyped(q.trim() !== "")}
        onPick={(t) => (t.act ? act(t.act, t.name) : t.href && go(t.href))}
      />
      {toast}
      {!typed && view.ranked.length > 0 && (
        <div className="k-stack g2" aria-label={W.inPlace.ranked(F.time(view.minute))}>
          {view.ranked.map((c) =>
            c.act.type === "open" ? (
              <a key={c.key} href={c.act.href} className="k-plain">
                <Box entry={c.entry} density="row" rail={false} />
              </a>
            ) : (
              <button
                key={c.key}
                type="button"
                className="k-pick"
                disabled={busy}
                onClick={() => {
                  const a = c.act;
                  start(() =>
                    a.type === "done"
                      ? acts.tick(a.id, day, isToday)
                      : a.type === "pour"
                        ? acts.water(day, a.ml, isToday)
                        : a.type === "gym"
                          ? acts.gym(a.routineId)
                          : Promise.resolve(),
                  );
                }}
              >
                <Box entry={c.entry} density="row" rail={false} />
              </button>
            ),
          )}
        </div>
      )}
      {!typed && (
        <details className="k-fold" open={view.ranked.length === 0}>
          <summary>
            {W.inPlace.all} <span className="k-meta">{view.doors}</span>
          </summary>
          <div className="k-foldbody">
            {/* what the search does not find is made first, at the head (VIS-110) */}
            <div className="k-grid">{view.make.map(door)}</div>
            {view.groups.map((g) => (
              <div key={g.name} className="k-stack g2">
                <h3 className="k-label">{g.name}</h3>
                <div className="k-grid">{g.rows.map(door)}</div>
              </div>
            ))}
          </div>
        </details>
      )}
    </section>
  );
}

/** The «+» tile: a square like the gear beside it; pressed while its panel is open. */
export function AddTile({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="k-btn icon"
      aria-label={open ? W.inPlace.close : W.inPlace.title}
      aria-expanded={open}
      onClick={onToggle}
    >
      <Glyph of={{ ui: open ? "close" : "add" }} size="m" />
    </button>
  );
}

/** The day's head: the tile sits in the title's row, the panel right under the header. */
const Spot = createContext<{ open: boolean; toggle: () => void } | null>(null);

export function AddHead({
  acts,
  asked,
  children,
}: {
  acts: AddActs;
  asked: Asked;
  /** The header, holding `AddHeadTile` where the tile goes. */
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Spot.Provider value={{ open, toggle: () => setOpen((o) => !o) }}>
      {children}
      {open && (
        <div className="k-section g2">
          <AddPanel acts={acts} asked={asked} />
        </div>
      )}
    </Spot.Provider>
  );
}

export function AddHeadTile() {
  const s = useContext(Spot);
  return s ? <AddTile open={s.open} onToggle={s.toggle} /> : null;
}
