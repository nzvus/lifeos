/**
 * A percorso's box in the Elenco (PAT-30 level 1, PAT-108; his W-22: «i percorsi vanno ripensati
 * alla tile»; Q-100 (a), his «yc» 29 Nov). Shut: its drawing, its name, how often he took it
 * (ATT-113). Open: its modo and its three numbers — km, durata, a piedi (ATT-88…91) — each a
 * tile changed where it is (PAT-13, his §311: held, a drop-down or a number), then one actions
 * row with its map. No sentence (VIS-111).
 */
import {
  F,
  PlanBox,
  SHUT_ROW,
  type BoxEntry,
  type Fact,
  type PlanAction,
} from "@lifeos/kit";
import { at, planBox } from "@/features/box/plan";
import { MODE_WORDS } from "@/features/movement-words";
import { objects } from "@/i18n/objects";

export type RouteRow = {
  id: string;
  name: string;
  mode: string;
  distanceKm: number | null;
  durationMin: number | null;
  walkingM: number | null;
  mapsUrl: string | null;
  uses: number;
};
type Save = (key: string, value: string | number) => Promise<string | null>;
const W = objects.fields["route"]!;
const MODES = Object.entries(MODE_WORDS).map(([value, label]) => ({ value, label }));

/** Its values as tiles, in the row's order; «—» = not set. With `save`, each is changed in place. */
export function routeFacts(r: RouteRow, save?: Save): Fact[] {
  const num = (key: "distanceKm" | "durationMin" | "walkingM", unit: string): Fact => ({
    key,
    label: W[key]!,
    shown: r[key] === null ? "—" : F.num(r[key], unit),
    ...(save ? { edit: { value: r[key] ?? 0, save: (n: number) => save(key, n) } } : {}),
  });
  return [
    {
      key: "mode",
      label: W["mode"]!,
      shown: MODE_WORDS[r.mode] ?? r.mode,
      ...(save
        ? {
            choose: {
              value: r.mode,
              options: MODES,
              save: (v: string) => save("mode", v),
            },
          }
        : {}),
    },
    num("distanceKm", "km"),
    num("durationMin", "min"),
    num("walkingM", "m"),
  ];
}

/** A percorso's closed box: its icon by mode, its name, its uses (his §346); also «Unisci»'s rows. */
export const routeEntry = (r: RouteRow): BoxEntry => ({
  fam: "train",
  of: { kind: "trip", sub: r.mode },
  title: r.name,
  // the uses as the value, as a scheda's and an esercizio's (his §346)
  value: F.plural(r.uses, "volta", "volte"),
});

export function RoutePlanBox({
  r,
  actions,
  onEdit,
  onRename,
  mark,
}: {
  r: RouteRow;
  /** Its verbs (PAT-101); its map is added here, first. */
  actions: PlanAction[];
  /** One of its values saved in place (PAT-13): by key; a refusal, or null. */
  onEdit?: Save;
  /** A long press on the title renames it: a refusal, or null. */
  onRename?: (name: string) => Promise<string | null>;
  /** Its mark in the list (Q-314 (a)). */
  mark?: Pick<BoxEntry, "mark" | "markLabel">;
}) {
  const facts = routeFacts(r, onEdit);
  return (
    <PlanBox
      {...SHUT_ROW}
      {...(onRename ? { onRename } : {})}
      entry={{ ...routeEntry(r), ...mark }}
      actions={[
        ...(r.mapsUrl
          ? [{ key: "maps", label: objects.route.maps, href: r.mapsUrl }]
          : []),
        ...actions,
      ]}
      // everything by slot key, through the one door (PAT-108, Q-75 (a))
      {...planBox("route", {
        facts: facts.flatMap((f) => at(f.key, [f])),
      })}
      factsLabel={r.name}
    />
  );
}
