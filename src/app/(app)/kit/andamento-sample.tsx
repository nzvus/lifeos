/**
 * The Andamento tiles (proposals of 24 Nov, §258): shaped on his data of October–November (his
 * weight smoothed, his nights, his week of water); the creatine stores modelled. A sample, not his
 * live data.
 */
import { Andamento } from "@lifeos/kit";

const SMOOTH = [
  75.86, 76.04, 75.97, 75.78, 75.71, 75.68, 75.59, 75.69, 76.02, 76.01, 75.86, 76.22,
  76.21, 76.35, 76.3, 76.35, 76.12, 76.09, 76.19, 76.05, 75.83, 75.78, 76.13, 76.35,
];
const STORES = [
  0.31, 0.34, 0.37, 0.36, 0.39, 0.42, 0.41, 0.44, 0.47, 0.46, 0.45, 0.48, 0.5, 0.49, 0.52,
  0.51, 0.5, 0.53, 0.55, 0.54, 0.53, 0.56, 0.58, 0.57, 0.59, 0.6, 0.59, 0.61,
];
const NIGHTS = [
  { bed: 6.53, wake: 13.25 },
  { bed: 6.2, wake: 11.28 },
  { bed: 4.83, wake: 12.17 },
  { bed: 5, wake: 12.25 },
  { bed: 6.5, wake: 14 },
  { bed: 7.22, wake: 13.33 },
  { bed: 5.4, wake: 13.15 },
  { bed: 5.18, wake: 12.38 },
  { bed: 6.67, wake: 12.62 },
  { bed: 5.5, wake: 13.03 },
  { bed: 6.62, wake: 13.2 },
  { bed: 10.07, wake: 14.27 },
  { bed: 5.08, wake: 13.5 },
  { bed: 5.57, wake: 13.2 },
];

export function AndamentoSample() {
  return (
    <section className="k-section g2" id="andamento" aria-label="Andamento, le proposte">
      <h2>Andamento · la tile è lo strumento</h2>
      <div className="k-atgrid">
        <Andamento
          wide
          d={{
            kind: "trend",
            fam: "fam-body",
            name: "Peso",
            value: "76,3",
            unit: "kg",
            say: "fermo da 4 settimane · per 72,3 il 20 dic servono −0,9 kg/sett.",
            tone: "warn",
            smooth: SMOOTH,
            lo: 71.6,
            hi: 77.2,
            goal: 72.3,
            goalLabel: "obiettivo 72,3 · 20 dic",
            fan: { steps: 10, to: 76.4, spread: 0.9 },
          }}
        />
        <Andamento
          d={{
            kind: "tank",
            fam: "fam-habit",
            name: "Creatina",
            value: "61",
            unit: "%",
            say: "piene tra 6 giorni",
            tone: "good",
            level: 0.61,
            history: STORES,
            fullLabel: "piene",
          }}
        />
        <Andamento
          d={{
            kind: "gauge",
            fam: "fam-drink",
            name: "Acqua",
            value: "3",
            unit: "/ 2,9 l",
            say: "1 giorno su 7 al bisogno",
            tone: "warn",
            days: [
              { d: "M", share: 0.6 },
              { d: "M", share: 0.6 },
              { d: "G", share: 0.6 },
              { d: "V", share: 0.34 },
              { d: "S", share: 0.34 },
              { d: "D", share: 0 },
              { d: "L", share: 1.03 },
            ],
          }}
        />
        <Andamento
          wide
          d={{
            kind: "nights",
            fam: "fam-sleep",
            name: "Sonno",
            value: "6 h 48",
            say: "a letto verso le 00:10 ± 1 h 20 · una notte alle 04:04",
            tone: "warn",
            nights: NIGHTS,
            usual: { bed: 6.17, wake: 12.97, spread: 0.6 },
            axis: ["18", "21", "00", "03", "06", "09", "12"],
          }}
        />
      </div>
    </section>
  );
}
