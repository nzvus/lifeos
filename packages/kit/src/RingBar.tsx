"use client";
/**
 * RingBar — a macro ring tapped grows into its bar (W-47 round 3, his 2 Dec «quando tocchi i macro
 * cambia sia la barra su che i grafici giù»; VIS-50, VIS-52): the pasti as parts in the ring's own
 * colours, the zones ruler under it, the icon and grams at its end — the macro bar's look
 * (`BarPiece`). Its range is the ring's tile just above it: not twice (rule 03).
 */
import { Glyph } from "./Glyph";
import { F } from "./format";
import { useWidth } from "./width";
import { BarPiece } from "./EnergyBars";
import { dimmed } from "./energy";
import { macroRings, zoneStrip } from "./macro-rings";
import type { NutrientsData } from "./nutrient-rows";

export function RingBar({ data, k }: { data: NutrientsData; k: string }) {
  const [ref, W] = useWidth(312);
  const rings = macroRings(data, "foods", null);
  const i = rings.findIndex((r) => r.key === k);
  const r = rings[i];
  if (!r) return null;
  const g = Math.max(r.v, r.hi ?? 0) * 1.38 || 1;
  let x = 0;
  return (
    <div ref={ref} className="k-ringbar">
      <BarPiece
        parts={r.parts.map((q, j) => ({
          key: q.key + j,
          from: (q.g0 / g) * 100,
          to: (q.g1 / g) * 100,
          title: q.key,
          bg: q.planned ? dimmed(q.c) : q.c,
          ...(q.planned ? { planned: true } : {}),
        }))}
        strip={zoneStrip(data.macros[i]?.zones, r.v, g).map((z) => {
          const from = x * 100;
          x += z.w;
          return {
            from,
            to: x * 100,
            bg: `var(--heat-${z.level})`,
            ...(z.on ? { on: true } : {}),
          };
        })}
        tone={r.tone}
        width={W}
        end={
          <>
            <Glyph of={{ nutrient: k }} size="xs" />
            <b>{F.num(Math.round(r.v), "g")}</b>
          </>
        }
      />
    </div>
  );
}
