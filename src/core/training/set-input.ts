/**
 * core/training/set-input.ts — a serie as typed in the gym, checked (V-05): reps or a time,
 * the load exact, the total stored. Pure; split from write.ts.
 */
export type SetInput = {
  reps: string;
  loadKg: string;
  rir: string;
  durationS: string;
  warmup: boolean;
  /** The load typed is one dumbbell's: the stored load is twice it (03 T-10). */
  perDumbbell?: boolean;
};
export type CheckedSet = {
  reps: number | null;
  /** Always the total. */
  loadKg: string | null;
  loadEntry: "total" | "per_dumbbell";
  rir: number | null;
  durationS: number | null;
  warmup: boolean;
};
export type SetError = "reps" | "loadKg" | "rir" | "durationS" | "empty";

const INT = /^\d+$/;
const KG = /^\d+([.,]\d{1,2})?$/;

/** Pure: a typed set, or what is wrong with it. A set needs reps or a time. */
export function checkSet(
  s: SetInput,
): { ok: true; set: CheckedSet } | { ok: false; error: SetError } {
  const t = (x: string) => x.trim();
  const reps = t(s.reps);
  const kg = t(s.loadKg).replace(",", ".");
  const rir = t(s.rir);
  const dur = t(s.durationS);
  if (reps !== "" && (!INT.test(reps) || Number(reps) > 200))
    return { ok: false, error: "reps" };
  if (kg !== "" && (!KG.test(kg) || Number(kg) > 1000))
    return { ok: false, error: "loadKg" };
  if (rir !== "" && (!INT.test(rir) || Number(rir) > 10))
    return { ok: false, error: "rir" };
  if (dur !== "" && (!INT.test(dur) || Number(dur) > 36000))
    return { ok: false, error: "durationS" };
  if (reps === "" && dur === "") return { ok: false, error: "empty" };
  return {
    ok: true,
    set: {
      reps: reps === "" ? null : Number(reps),
      loadKg: kg === "" ? null : s.perDumbbell ? String(Number(kg) * 2) : kg,
      loadEntry: s.perDumbbell && kg !== "" ? "per_dumbbell" : "total",
      rir: rir === "" ? null : Number(rir),
      durationS: dur === "" ? null : Number(dur),
      warmup: s.warmup,
    },
  };
}
