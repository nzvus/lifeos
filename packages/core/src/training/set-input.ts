/**
 * core/training/set-input.ts — a set as typed in the gym, checked (V-05): reps or a time,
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

type Checked<T> = { ok: true; set: T } | { ok: false; error: SetError };

/**
 * Pure: what changed of a saved set, or what is wrong with it: only the fields given, so a change
 * never sends back what the page last read (ACT-13). The load comes with how it is typed.
 */
export function checkChange(c: Partial<SetInput>): Checked<Partial<CheckedSet>> {
  if (c.reps?.trim() === "" || c.durationS?.trim() === "")
    return { ok: false, error: "empty" };
  // a count is asked of a whole set only
  const all = checkSet({
    loadKg: "",
    rir: "",
    durationS: "",
    warmup: false,
    ...c,
    reps: c.reps ?? "1",
  });
  if (!all.ok) return all;
  const { reps, loadKg, loadEntry, rir, durationS, warmup } = all.set;
  const set = {
    ...(c.reps !== undefined ? { reps } : {}),
    ...(c.loadKg !== undefined ? { loadKg, loadEntry } : {}),
    ...(c.rir !== undefined ? { rir } : {}),
    ...(c.durationS !== undefined ? { durationS } : {}),
    ...(c.warmup !== undefined ? { warmup } : {}),
  };
  return Object.keys(set).length > 0 ? { ok: true, set } : { ok: false, error: "empty" };
}

/** Pure: a typed set, or what is wrong with it. A set needs reps or a time. */
export function checkSet(s: SetInput): Checked<CheckedSet> {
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
