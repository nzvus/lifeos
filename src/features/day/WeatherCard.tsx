"use client";
/**
 * The day's weather grown under its tile on the card (W-173, W-98; his 12 Dec: «quando si allarga
 * la tile del meteo diventa ridondante metterne due… vanno uniformate»): no head of its own (the
 * tile above says the sky and the degrees, rule 03), no levels (VIS-70: what is tapped grows),
 * every fact a tile (rule 04) — the day's range with the hour on it; humidity, daylight, the
 * city; the curve of the hours; the air on its scale (EEA); the sun's arc.
 */
import { F } from "@lifeos/kit";
import { airWords, type DayChips } from "@/core/engines/environment";

export function WeatherCard({
  w,
  place,
  hour,
}: {
  w: DayChips;
  place: string;
  hour: number;
}) {
  const lo = w.minC ?? 0;
  const hi = w.maxC ?? 0;
  const now = w.nowC ?? null;
  const pos = now !== null && hi > lo ? ((now - lo) / (hi - lo)) * 100 : null;
  return (
    <div className="k-wx tiles">
      <span
        className="k-wxhead"
        role="img"
        aria-label={"Minima " + F.num(lo, "°C") + ", massima " + F.num(hi, "°C")}
      >
        <span className="range" aria-hidden="true">
          <span>{Math.round(lo)}°</span>
          <span className="tr">
            <i />
            {pos !== null && (
              <b style={{ left: Math.max(0, Math.min(100, pos)) + "%" }} />
            )}
          </span>
          <span>{Math.round(hi)}°</span>
        </span>
      </span>
      <span className="k-wxline">
        {w.humidity !== null && <span>{F.num(w.humidity, "%")} umidità</span>}
        {w.daylightH !== null && <span>{F.hm(w.daylightH * 60)} di luce</span>}
        <span className="mut">{place}</span>
      </span>
      <div className="k-wxmore">
        <Curve hours={w.hours} hour={hour} />
        <div className="k-wxgrid">
          {w.aqi !== null && (
            <div>
              <span className="k-help">aria · {Math.round(w.aqi)}</span>
              <span
                className="aqs"
                role="img"
                aria-label={airWords(w.aqi) + ", indice " + Math.round(w.aqi)}
              >
                {/* six EEA bands of 20, the last open: the scale runs to 120 */}
                <b style={{ left: (Math.min(120, w.aqi) / 120) * 100 + "%" }} />
              </span>
              <span className={"k-help" + (w.aqi > 60 ? " warn" : "")}>
                {airWords(w.aqi)}
              </span>
            </div>
          )}
          {w.rise !== null && w.set !== null && (
            <div>
              <Arc rise={w.rise} set={w.set} at={hour * 60} />
              <span className="k-help">
                {F.time(w.rise)} – {F.time(w.set)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function Curve({ hours, hour }: { hours: (number | null)[]; hour: number }) {
  const pts = hours
    .map((t, h) => (t === null ? null : { h, t }))
    .filter((x): x is { h: number; t: number } => x !== null);
  if (pts.length < 2) return null;
  const W = 320;
  const H = 70;
  const lo = Math.min(...pts.map((p) => p.t)) - 1;
  const hi = Math.max(...pts.map((p) => p.t)) + 1;
  const x = (h: number) => 6 + (h * (W - 12)) / 23;
  const y = (t: number) => H - 14 - ((t - lo) / (hi - lo)) * (H - 26);
  const line = pts.map((p) => x(p.h).toFixed(1) + "," + y(p.t).toFixed(1)).join(" ");
  const area =
    "M" +
    x(pts[0]!.h) +
    "," +
    (H - 14) +
    " L" +
    line.replace(/ /g, " L") +
    " L" +
    x(pts.at(-1)!.h) +
    "," +
    (H - 14) +
    " Z";
  const nowP = pts.find((p) => p.h === hour);
  const top = pts.reduce((a, p) => (p.t > a.t ? p : a));
  const bot = pts.reduce((a, p) => (p.t < a.t ? p : a));
  return (
    <svg
      className="k-wxcurve"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={
        "Temperatura ora per ora, da " +
        Math.round(bot.t) +
        " a " +
        Math.round(top.t) +
        " gradi"
      }
    >
      <path d={area} className="ar" />
      <polyline points={line} className="ln" />
      <text x={x(top.h)} y={y(top.t) - 5} textAnchor="middle">
        {Math.round(top.t)}°
      </text>
      <text x={x(bot.h)} y={y(bot.t) - 5} textAnchor="middle">
        {Math.round(bot.t)}°
      </text>
      {nowP && <circle cx={x(nowP.h)} cy={y(nowP.t)} r="4" className="nw" />}
      {[0, 6, 12, 18, 23].map((h) => (
        <text key={h} x={x(h)} y={H - 2} textAnchor="middle">
          {String(h).padStart(2, "0")}
        </text>
      ))}
    </svg>
  );
}

function Arc({ rise, set, at }: { rise: number; set: number; at: number }) {
  const f = Math.max(0, Math.min(1, (at - rise) / Math.max(1, set - rise)));
  const a = Math.PI * (1 - f);
  const up = at >= rise && at <= set;
  return (
    <svg className="k-wxarc" viewBox="0 0 120 56" aria-hidden="true">
      <path d="M10 50 A50 40 0 0 1 110 50" className="tr" />
      <line x1="4" x2="116" y1="50" y2="50" className="hz" />
      {up && (
        <circle
          cx={60 + 50 * Math.cos(a)}
          cy={50 - 40 * Math.sin(a)}
          r="6"
          className="sn"
        />
      )}
    </svg>
  );
}
