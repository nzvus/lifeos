/**
 * The day's weather (VIS-75): shut, the drawing, the degrees now and the day's span; open, the
 * hours, the air and the light too. The caller says the words and keeps it open or shut.
 */
import { F } from "./format";

export type WeatherData = {
  icon: "sun" | "partly" | "cloud" | "fog" | "rain" | "snow" | "storm";
  /** «Sereno», and where. */
  word: string;
  place: string;
  /** Degrees: now, the day's lowest and highest (null: not known), each hour's. */
  now: number | null;
  span: { low: number; high: number } | null;
  hours: (number | null)[];
  /** The hour it is, 0–23. */
  hour: number;
  /** Small facts under the head («62 % umidità»); `doubt`: worth a look. */
  facts: readonly { key: string; text: string; doubt?: boolean }[];
  /** The European index and its word. */
  air: { index: number; word: string } | null;
  /** Minutes of the day. */
  sun: { rise: number; set: number } | null;
};

export function Weather({
  data: w,
  open,
  room = false,
  headSays = false,
  said,
  onTap,
}: {
  data: WeatherData;
  open: boolean;
  /** Its room alone, nothing seen or said: the weather is on its way, `data` gives the size. */
  room?: boolean;
  /** Its tile says the degrees now: not here again (rule 03). */
  headSays?: boolean;
  /** The whole of it in words, and what a tap does. */
  said: string;
  onTap: () => void;
}) {
  const s = w.span;
  const pos =
    w.now !== null && s && s.high > s.low
      ? ((w.now - s.low) / (s.high - s.low)) * 100
      : null;
  return (
    <div
      className={"k-wx" + (open ? " open" : "")}
      {...(room
        ? { "aria-hidden": true as const, style: { visibility: "hidden" as const } }
        : {})}
    >
      <button type="button" className="k-wxhead" aria-label={said} onClick={onTap}>
        <Sky icon={w.icon} />
        <span className="now">
          {!headSays && <b>{w.now !== null ? Math.round(w.now) + "°" : "–"}</b>}
          <small>
            {w.word} · {w.place}
          </small>
        </span>
        {s && (
          <span className="range" aria-hidden="true">
            <span>{Math.round(s.low)}°</span>
            <span className="tr">
              <i />
              {pos !== null && (
                <b style={{ left: Math.max(0, Math.min(100, pos)) + "%" }} />
              )}
            </span>
            <span>{Math.round(s.high)}°</span>
          </span>
        )}
      </button>
      <span className="k-wxline">
        {w.facts.map((f) => (
          <span
            key={f.key}
            className={f.doubt === undefined ? undefined : f.doubt ? "warn" : ""}
          >
            {f.text}
          </span>
        ))}
      </span>
      {open && (
        <div className="k-wxmore">
          <Curve hours={w.hours} hour={w.hour} />
          <div className="k-wxgrid">
            {w.air && (
              <div>
                <span className="k-help">aria · {Math.round(w.air.index)}</span>
                <span
                  className="aqs"
                  role="img"
                  aria-label={w.air.word + ", indice " + Math.round(w.air.index)}
                >
                  {/* six EEA bands of 20, the last open: the scale runs to 120 */}
                  <b style={{ left: (Math.min(120, w.air.index) / 120) * 100 + "%" }} />
                </span>
              </div>
            )}
            {w.sun && (
              <div>
                <Arc rise={w.sun.rise} set={w.sun.set} at={w.hour * 60} />
                <span className="k-help">
                  {F.time(w.sun.rise)} – {F.time(w.sun.set)}
                </span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function Sky({ icon }: { icon: WeatherData["icon"] }) {
  const cloud = (
    <path
      className="cl"
      d="M18 38h28a10 10 0 0 0 0-20 14 14 0 0 0-27-3A11 11 0 0 0 18 38z"
    />
  );
  return (
    <svg className={"k-sky-ico " + icon} viewBox="0 0 64 48" aria-hidden="true">
      {(icon === "sun" || icon === "partly") && (
        <g className="sun">
          <circle cx={icon === "sun" ? 32 : 24} cy={icon === "sun" ? 24 : 18} r="9" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
            <line
              key={a}
              x1={(icon === "sun" ? 32 : 24) + 13 * Math.cos((a * Math.PI) / 180)}
              y1={(icon === "sun" ? 24 : 18) + 13 * Math.sin((a * Math.PI) / 180)}
              x2={(icon === "sun" ? 32 : 24) + 17 * Math.cos((a * Math.PI) / 180)}
              y2={(icon === "sun" ? 24 : 18) + 17 * Math.sin((a * Math.PI) / 180)}
            />
          ))}
        </g>
      )}
      {icon !== "sun" && <g className="drift">{cloud}</g>}
      {icon === "rain" &&
        [22, 32, 42].map((x) => (
          <line key={x} className="drop" x1={x} y1="41" x2={x - 3} y2="47" />
        ))}
      {icon === "snow" &&
        [22, 32, 42].map((x) => (
          <circle key={x} className="flake" cx={x} cy="44" r="1.6" />
        ))}
      {icon === "fog" &&
        [36, 41].map((y) => (
          <line key={y} className="fog" x1="14" y1={y} x2="50" y2={y} />
        ))}
      {icon === "storm" && <path className="bolt" d="M33 36l-5 8h5l-3 6 8-10h-5l3-4z" />}
    </svg>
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
