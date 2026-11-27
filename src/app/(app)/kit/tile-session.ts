import type { TileData } from "@lifeos/kit";

/**
 * His session of 27 Nov (08:30, 47 min 06 s), every serie as logged: its start and length in
 * seconds from the session's start, reps, load (none: bodyweight), warm-up, RIR; one hue per
 * muscle. Counted on his 27 Nov export (proposal §367).
 */
export const SESSION_SETS: TileData = {
  kind: "sets",
  axis: 2826,
  groups: [
    { key: "Lat pulldown", label: "Lat pulldown", color: "var(--muscle-back)" },
    { key: "Pulley row", label: "Pulley row", color: "var(--muscle-back)" },
    { key: "Chest supp row", label: "Chest supp row", color: "var(--muscle-back)" },
    { key: "Preacher curl", label: "Preacher curl", color: "var(--muscle-arms)" },
    { key: "Cable biceps curl", label: "Cable biceps curl", color: "var(--muscle-arms)" },
    {
      key: "Hanging folded legs raises",
      label: "Hanging folded legs raises",
      color: "var(--muscle-core)",
    },
    {
      key: "Upper abdominal machine",
      label: "Upper abdominal machine",
      color: "var(--muscle-core)",
    },
  ],
  sets: [
    { at: 61, dur: 35, reps: 8, load: 25, warm: true, group: "Lat pulldown" },
    { at: 151, dur: 23, reps: 5, load: 40, warm: true, group: "Lat pulldown" },
    { at: 189, dur: 13, reps: 3, load: 50, warm: true, group: "Lat pulldown" },
    { at: 259, dur: 49, reps: 10, load: 55, group: "Lat pulldown" },
    { at: 379, dur: 40, reps: 10, load: 55, group: "Lat pulldown" },
    { at: 514, dur: 34, reps: 8, load: 55, rir: 0, group: "Lat pulldown" },
    { at: 638, dur: 33, reps: 11, load: 40, group: "Pulley row" },
    { at: 761, dur: 31, reps: 10, load: 40, group: "Pulley row" },
    { at: 883, dur: 28, reps: 9, load: 40, rir: 0, group: "Pulley row" },
    { at: 1008, dur: 40, reps: 9, load: 35, group: "Chest supp row" },
    { at: 1141, dur: 37, reps: 9, load: 35, group: "Chest supp row" },
    { at: 1274, dur: 35, reps: 9, load: 35, rir: 0, group: "Chest supp row" },
    { at: 1597, dur: 47, reps: 12, load: 25, group: "Preacher curl" },
    { at: 1735, dur: 35, reps: 11, load: 25, group: "Preacher curl" },
    { at: 1867, dur: 31, reps: 9, load: 25, rir: 0, group: "Preacher curl" },
    { at: 2032, dur: 35, reps: 11, load: 40, group: "Cable biceps curl" },
    { at: 2151, dur: 30, reps: 10, load: 40, group: "Cable biceps curl" },
    { at: 2282, dur: 30, reps: 10, load: 40, rir: 0, group: "Cable biceps curl" },
    { at: 2374, dur: 36, reps: 12, group: "Hanging folded legs raises" },
    { at: 2468, dur: 32, reps: 9, group: "Hanging folded legs raises" },
    { at: 2579, dur: 31, reps: 10, rir: 1, group: "Hanging folded legs raises" },
    { at: 2665, dur: 22, reps: 10, load: 70, group: "Upper abdominal machine" },
    { at: 2707, dur: 20, reps: 10, load: 70, group: "Upper abdominal machine" },
    { at: 2791, dur: 27, reps: 9, load: 70, rir: 0, group: "Upper abdominal machine" },
  ],
};
