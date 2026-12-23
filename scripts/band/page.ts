/**
 * scripts/band/page.ts — the dry run's page (W-233): each day the band knows, what the app reads
 * of it today and what it would read after, in the user's language, with the reason in one line.
 * A page to judge the data, not a proposal of a look: no screen of the app is drawn here.
 */
import { type Fact, type Hours, nightIn, sealOf } from "../../packages/core/src/band";
import { localParts } from "../../packages/core/src/engines/time";
import { FIELDS, NAMES } from "../../shells/web/src/features/day/words";

type Read = { steps: number | null; night: { bed: Date; wake: Date } | null };
export type DayRead = {
  day: string;
  before: Read;
  after: Read;
  /** The counts the user typed that day. */
  typed: { at: Date | null; steps: number }[];
  band: {
    steps: number | null;
    hours: Hours | null;
    night: Fact | null;
    vitals: Record<string, number>;
  };
  nightFrom: "band" | "typed";
  differ: boolean;
  /** The day was not over when the file was made. */
  open: boolean;
};
export type Dry = {
  days: DayRead[];
  timeZone: string;
  /** When the export was made: what was typed later is not on the page. */
  exported: Date;
  bandTo: Date;
  /** The days the band does not know: how many read as before, of how many. */
  same: number;
  old: number;
};

const VITALS: [string, string][] = [
  ["hrRest", ""],
  ["hrMean", ""],
  ["hrMin", ""],
  ["hrMax", ""],
  ["stressMean", ""],
  ["spo2Mean", " %"],
];
const n = (x: number) => Math.round(x).toLocaleString("it-IT", { useGrouping: "always" });
const hm = (min: number) =>
  min >= 60
    ? `${Math.floor(min / 60)} h ${String(min % 60).padStart(2, "0")}`
    : `${min} min`;

export function page(d: Dry): string {
  const clock = (x: Date) => {
    const m = localParts(x, d.timeZone).minute;
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  };
  const stamp = (x: Date) =>
    x.toLocaleString("it-IT", {
      timeZone: d.timeZone,
      day: "numeric",
      month: "long",
      hour: "2-digit",
      minute: "2-digit",
    });
  const title = (day: string) =>
    new Date(day + "T12:00Z").toLocaleDateString("it-IT", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
  const span = (x: { bed: Date; wake: Date } | null) =>
    x
      ? `${clock(x.bed)} – ${clock(x.wake)}<small>${hm(Math.round((+x.wake - +x.bed) / 60_000))}</small>`
      : "niente";
  const row = (what: string, was: string, now: string, why: string) =>
    `<div class="row${was === now ? " same" : ""}"><h3>${what}</h3><p><span>prima</span><b>${was}</b></p><p><span>dopo</span><b>${now}</b></p><em>${why}</em></div>`;

  const steps = (x: DayRead) => {
    const [was, now] = [x.before.steps, x.after.steps];
    if (x.band.steps === null && was === null) return "";
    const total = x.typed.find((t) => t.at === null);
    const last = [...x.typed].sort((a, b) => +(a.at ?? 0) - +(b.at ?? 0)).at(-1);
    const why =
      x.band.steps === null
        ? "Il braccialetto non ha passi di questo giorno: resta il tuo numero."
        : total
          ? `Hai scritto un totale senza ora: vale il tuo. Il braccialetto dice ${n(x.band.steps)}.`
          : last
            ? `Alle ${clock(last.at!)} hai scritto ${n(last.steps)}: da lì in poi si aggiungono i passi del braccialetto, che da solo ne conta ${n(x.band.steps)}.`
            : "Li ha contati il braccialetto: qui non avevi scritto niente.";
    const lost = x.band.hours?.lost
      ? ` Di ${n(x.band.hours.lost.steps)} non si sa l’ora: sono solo nel totale.`
      : "";
    const say = (v: number | null) => (v === null ? "niente" : n(v));
    return row(NAMES["steps"] ?? "Passi", say(was), say(now), why + lost);
  };
  const sleep = (x: DayRead) => {
    if (!x.band.night && !x.before.night) return "";
    const b = x.band.night;
    const said = b && { bed: b.startAt!, wake: b.endAt! };
    const both = b && x.before.night;
    const why = !b
      ? "Il braccialetto non ha questa notte: resta la tua."
      : !both
        ? "L’ha vista il braccialetto: qui non avevi scritto niente."
        : x.nightFrom === "band"
          ? "I tuoi orari sono entro mezz’ora: valgono quelli del braccialetto. La tua «Qualità» resta."
          : x.differ
            ? `Vale la tua. Il braccialetto dice ${clock(said!.bed)} – ${clock(said!.wake)}: più di mezz’ora di differenza, scegli tu quale tenere.`
            : "Vale la tua.";
    const minutes = b ? nightIn(sealOf(b)) : {};
    const list = (["deepMin", "lightMin", "remMin", "awakeMin"] as const).flatMap((k) =>
      minutes[k] === undefined ? [] : [`${FIELDS[k]} ${hm(minutes[k])}`],
    );
    return row(
      NAMES["sleep"] ?? "Sonno",
      span(x.before.night),
      span(x.after.night),
      why + (list.length ? ` Il braccialetto ha segnato: ${list.join(", ")}.` : ""),
    );
  };
  const vitals = (x: DayRead) => {
    const own = VITALS.filter(([k]) => x.band.vitals[k] !== undefined);
    if (own.length === 0) return "";
    const list = own.map(
      ([k, unit]) => `<li><b>${n(x.band.vitals[k]!)}${unit}</b>${label(k)}</li>`,
    );
    return `<div class="row"><h3>${NAMES["vitals"]}</h3><em>Nuovi: per ora non si vedono in nessuna pagina.</em><ul>${list.join("")}</ul></div>`;
  };
  /** «medio» alone says nothing outside its group: the pulse's three get its word. */
  const label = (k: string) =>
    k.startsWith("hr") && k !== "hrRest" ? `Battito ${FIELDS[k]}` : FIELDS[k];

  const section = (x: DayRead) =>
    `<section><h2>${title(x.day)}</h2>${
      x.open
        ? "<p class=soft>Il giorno non era finito quando il file è stato fatto: i numeri crescono con le letture dopo.</p>"
        : ""
    }${steps(x)}${sleep(x)}${vitals(x)}</section>`;

  return `<!doctype html><html lang="it"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Il braccialetto, prova su una copia</title><style>${CSS}</style>
<main><h1>Cosa cambierebbe con i dati del braccialetto</h1>
<p>È una prova su una copia. <b>Nell’app non è stato scritto niente.</b></p>
<p class="soft">Dati del braccialetto fino al ${stamp(d.bandTo)}. Copia dei tuoi dati del ${stamp(d.exported)}: quello che hai scritto dopo qui manca.</p>
${d.days.map(section).join("\n")}
<section><h2>Tutti gli altri giorni</h2><p>Si leggono come prima: ${n(d.same)} su ${n(d.old)}.</p></section>
<section><h2>Le regole</h2><ul class="rules">
<li><b>${NAMES["steps"] ?? "Passi"}</b> Se correggi il numero, vale il tuo da quel momento e il braccialetto va avanti da lì. Se correggi un giorno passato, il tuo è il totale.</li>
<li><b>${NAMES["sleep"] ?? "Sonno"}</b> Se i due orari sono entro mezz’ora dai tuoi, valgono quelli del braccialetto. Se no vale la tua notte.</li>
<li><b>Sempre</b> Quello che scrivi tu non viene mai cambiato né tolto. Una notte del braccialetto che cancelli non torna.</li></ul></section></main></html>
`;
}

const CSS = `:root{color-scheme:dark;--g:#12141a;--p:#1b1e27;--i:#e9ebf2;--s:#a3a9b8;--b:#4fd1b5}
*{box-sizing:border-box}body{margin:0;background:var(--g);color:var(--i);font:16px/1.5 system-ui,sans-serif}
main{max-width:640px;margin:auto;padding:20px 14px 48px}h1{font-size:24px;line-height:1.2;margin:0 0 12px}h2{font-size:19px;margin:0 0 10px}h2::first-letter{text-transform:uppercase}
p{margin:0 0 10px}.soft{color:var(--s)}section{background:var(--p);border-radius:14px;padding:16px 14px;margin:16px 0}
.row{display:grid;grid-template-columns:1fr 1fr;gap:2px 12px;padding:12px 0;border-top:1px solid #343947}.row h3{grid-column:1/-1;font-size:16px;margin:0}
.row p{margin:0}.row span{display:block;font-size:13px;color:var(--s)}.row p b{font-size:20px;line-height:1.3}.row small{display:block;font-size:14px;font-weight:400;color:var(--s)}
.row p:nth-of-type(2) b{color:var(--b)}.row.same p:nth-of-type(2) b{color:inherit}.row em{grid-column:1/-1;font-style:normal;font-size:15px;color:var(--s);margin-top:4px}
ul{list-style:none;padding:0;margin:8px 0 0;grid-column:1/-1;display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:8px}
li{background:#252936;border-radius:10px;padding:8px 12px;font-size:14px;color:var(--s)}li b{display:block;font-size:19px;color:var(--i)}
.rules{display:block}.rules li{background:none;padding:0 0 10px;font-size:15px}.rules li b{font-size:15px}`;
