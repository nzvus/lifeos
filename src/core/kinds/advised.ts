/**
 * core/kinds/advised.ts — each built-in kind's «advised» hours (MOD-60 change, Q-503 (a), Q-504 (a),
 * his «yc» 13 Dec), the rows A–J of the edit-engine change's «Step 4c». The evidence:
 * `LIFEOS/review/2026-12-13/hours/reports/Best hours per daily thing.md`. The numbers already in code
 * are read, not copied: `MEAL_SESSION` (ISSN 2017), `BED_TAPER_MIN` (water), `lastDoseAt` (the
 * `lastDose` anchor, Gardiner 2023). A kind with no rule has no band (creatine: Candow 2022).
 */
import { BED_TAPER_MIN } from "../engines/hydration";
import { MEAL_SESSION, type AdvisedRule } from "../engines/time";

/** AASM/SRS 2015 (≥ 7 h), NSF 2015 (7–9 h). */
const SLEEP_H = { min: 7, max: 9 };
/** Regularity: no source gives a tolerance; ± 30 min is a reading (estimate). */
const BED_EVEN_MIN = 30;
/** Exercise ending ≥ 2 h before bed (Frimpong 2021; Stutz 2019 ≥ 1 h); the last meal bed − 2…4 h. */
const BED_MARGIN_MIN = 120;
/** Weigh-in: after waking, before food or drink (convention). */
const WEIGH_MIN = 60;
/** ISSN 2017 «≈ 30 min before sleep», read as the last hour (estimate). */
const SNACK_MIN = 60;

const [PRE, POST] = MEAL_SESSION.bands as [
  (typeof MEAL_SESSION.bands)[0],
  (typeof MEAL_SESSION.bands)[0],
];

const coffee: AdvisedRule = {
  rule: "F",
  when: "caffeine",
  from: { at: "wake", min: 0 },
  to: { at: "lastDose", min: 0 },
  strength: "meta-analysis",
  source: "Gardiner 2023",
};

export const ADVISED: Record<string, AdvisedRule[]> = {
  sleep: [
    {
      rule: "A",
      when: "!end",
      from: { at: "bed", min: -BED_EVEN_MIN },
      to: { at: "bed", min: BED_EVEN_MIN },
      strength: "stima",
      source: "Windred 2024",
    },
    {
      rule: "B",
      when: "end",
      from: { at: "bed", min: SLEEP_H.min * 60 },
      to: { at: "bed", min: SLEEP_H.max * 60 },
      strength: "guideline",
      source: "AASM/SRS 2015, NSF 2015",
    },
  ],
  weigh_in: [
    {
      rule: "C",
      from: { at: "wake", min: 0 },
      to: { at: "wake", min: WEIGH_MIN },
      strength: "convention",
      source: "Turicchi 2020",
    },
  ],
  meal: [
    coffee,
    {
      rule: "D",
      when: "!proteinSnack",
      from: { at: "sessionStart", min: PRE.min },
      to: { at: "sessionStart", min: PRE.max },
      strength: "stima",
      source: "ISSN 2017, Burke 2011",
    },
    {
      rule: "E",
      when: "!proteinSnack",
      from: { at: "sessionEnd", min: POST.min },
      to: { at: "sessionEnd", min: POST.max },
      strength: "position",
      source: "ISSN 2017",
    },
    {
      rule: "G",
      when: "!proteinSnack",
      from: { at: "wake", min: 0 },
      to: { at: "bed", min: -BED_MARGIN_MIN },
      strength: "stima",
      source: "Vujović 2022",
    },
    {
      rule: "H",
      when: "proteinSnack",
      from: { at: "bed", min: -SNACK_MIN },
      to: { at: "bed", min: 0 },
      strength: "position",
      source: "ISSN 2017",
    },
  ],
  intake: [coffee],
  water: [
    {
      rule: "I",
      from: { at: "wake", min: 0 },
      to: { at: "bed", min: -BED_TAPER_MIN },
      strength: "convention",
      source: "AAFP 2025",
    },
  ],
  session: [
    {
      rule: "J",
      from: { at: "wake", min: 0 },
      to: { at: "bed", min: -BED_MARGIN_MIN, lessLength: true },
      strength: "stima",
      source: "Frimpong 2021, Stutz 2019",
    },
  ],
};
