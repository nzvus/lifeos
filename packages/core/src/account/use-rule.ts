/**
 * core/account/use-rule.ts — his numbers of «preferito» and «disusato» (MOD-20; his W-78,
 * Q-315 (a)), kept in `settings.prefs.use`, so they need no column. Read with the day's clock
 * (`readClock`), never on their own: no read added to a page.
 */
import { USE_RANGE, USE_RULE, useRuleOf, type UseRule } from "../catalog/disused";
import type { Db } from "../db/db";
import type { Owner } from "../identity/owner";
import * as z from "zod";
import { call, defineVerb } from "../verbs/door";
import { putPref } from "./prefs";

export type UseRuleError = Partial<Record<keyof UseRule, "invalid" | "range">>;

/** Pure: the form as a rule, or which number is wrong; an empty field takes its default. */
export function checkUseRule(
  raw: Partial<Record<keyof UseRule, string>>,
): { ok: true; rule: UseRule } | { ok: false; errors: UseRuleError } {
  const errors: UseRuleError = {};
  const rule = { ...USE_RULE };
  for (const k of Object.keys(USE_RULE) as (keyof UseRule)[]) {
    const s = (raw[k] ?? "").trim();
    if (s === "") continue;
    if (!/^\d+$/.test(s)) errors[k] = "invalid";
    else if (Number(s) < USE_RANGE[k].min || Number(s) > USE_RANGE[k].max)
      errors[k] = "range";
    else rule[k] = Number(s);
  }
  return Object.keys(errors).length ? { ok: false, errors } : { ok: true, rule };
}

/** Sets the five, leaving the other prefs as they are; out of range falls back to the default. */
export const saveUseRuleVerb = defineVerb({
  name: "saveUseRule",
  input: z.unknown(),
  write: async (w, rule) => {
    const clean = useRuleOf({ use: rule });
    await putPref(w, "use", clean);
    return clean;
  },
});

export function saveUseRule(db: Db, owner: Owner, rule: UseRule): Promise<UseRule> {
  return call(db, owner, saveUseRuleVerb, rule);
}
