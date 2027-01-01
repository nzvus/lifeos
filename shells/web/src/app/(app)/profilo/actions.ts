"use server";
/** Saving the settings (V-14): the session's owner, the form checked by core, then saved. */
import { revalidatePath } from "next/cache";
import { typedNumber } from "@lifeos/kit";
import { formOf } from "@/app/_server/form";
import { requireOwner } from "@/app/_server/owner";
import { getDb } from "@/app/_server/runtime";
import {
  checkSettings,
  saveSettings,
  type SettingsInput,
} from "@lifeos/core/account/settings";
import { redirect } from "next/navigation";
import { savePlace } from "@lifeos/core/account/place";
import { saveTiming } from "@lifeos/core/account/timing";
import { checkUseRule, saveUseRule } from "@lifeos/core/account/use-rule";
import { saveRack } from "@lifeos/core/account/rack";
import { USE_RANGE, type UseRule } from "@lifeos/core/catalog/disused";
import { SLACK_RANGE, type PastPlanned } from "@lifeos/core/entries/timing";
import { geocodeUrl, readGeocode } from "@lifeos/core/engines/environment";
import type { SettingsState } from "@/features/account/SettingsForm";

const WORDS: Record<keyof SettingsInput, Record<"invalid" | "range", string>> = {
  sex: { invalid: "Scegli una delle due.", range: "Scegli una delle due." },
  birthYear: {
    invalid: "Scrivi l’anno, per esempio 1998.",
    range: "Serve un anno da adulti.",
  },
  heightCm: {
    invalid: "Scrivi i centimetri, per esempio 178.",
    range: "Tra 100 e 250 cm.",
  },
  timeZone: { invalid: "Un fuso come Europe/Rome.", range: "Un fuso come Europe/Rome." },
  boundary: { invalid: "Un’ora come 04:00.", range: "Prima di mezzogiorno." },
};

export async function saveSettingsForm(
  prev: SettingsState,
  data: FormData,
): Promise<SettingsState> {
  const owner = await requireOwner();
  const form = formOf(data);
  const checked = checkSettings(
    {
      sex: form["sex"] ?? "",
      birthYear: form["birthYear"] ?? "",
      heightCm: form["heightCm"] ?? "",
      timeZone: form["timeZone"] ?? "",
      boundary: form["boundary"] ?? "",
    },
    new Date().getUTCFullYear(),
  );
  // The time decides the state (MOD-15 as amended): the slack and what a past planned becomes.
  const slack = typedNumber(form["slackMin"] ?? "", true);
  const slackOk =
    slack !== null &&
    Number.isInteger(slack) &&
    slack >= SLACK_RANGE.min &&
    slack <= SLACK_RANGE.max;
  if (!checked.ok || !slackOk) {
    const errors: Record<string, string> = {};
    if (!checked.ok)
      for (const [k, code] of Object.entries(checked.errors))
        if (code) errors[k] = WORDS[k as keyof SettingsInput][code];
    if (!slackOk)
      errors["slackMin"] = `Minuti interi, da ${SLACK_RANGE.min} a ${SLACK_RANGE.max}.`;
    return { errors, values: form, saved: false, n: prev.n + 1 };
  }
  await saveSettings(await getDb(), owner, checked.profile);
  await saveTiming(await getDb(), owner, {
    slackMin: slack,
    pastPlanned: form["pastPlanned"] as PastPlanned,
  });
  revalidatePath("/", "layout");
  return { errors: {}, values: form, saved: true, n: prev.n + 1 };
}

/** «Preferiti e disusati»: his five numbers (MOD-20; Q-315 (a)), checked by core, then saved. */
export async function saveUseRuleForm(
  prev: SettingsState,
  data: FormData,
): Promise<SettingsState> {
  const owner = await requireOwner();
  const form = formOf(data);
  const checked = checkUseRule(form);
  if (!checked.ok) {
    const errors: Record<string, string> = {};
    for (const k of Object.keys(checked.errors) as (keyof UseRule)[])
      errors[k] = `Un numero intero, da ${USE_RANGE[k].min} a ${USE_RANGE[k].max}.`;
    return { errors, values: form, saved: false, n: prev.n + 1 };
  }
  await saveUseRule(await getDb(), owner, checked.rule);
  revalidatePath("/", "layout");
  return { errors: {}, values: form, saved: true, n: prev.n + 1 };
}

/** «Manubri»: his gym's dumbbells (Q-361 (a)); empty takes them out. */
export async function saveRackForm(
  prev: SettingsState,
  data: FormData,
): Promise<SettingsState> {
  const owner = await requireOwner();
  const form = formOf(data);
  const ok = await saveRack(await getDb(), owner, (form["rack"] ?? "").slice(0, 400));
  if (!ok)
    return {
      errors: { rack: "I kg separati da spazi, per esempio 2–10 12,5 15." },
      values: form,
      saved: false,
      n: prev.n + 1,
    };
  revalidatePath("/", "layout");
  return { errors: {}, values: form, saved: true, n: prev.n + 1 };
}

/** «Il tempo»: the city, found by Open-Meteo's geocoder; empty takes it out. */
export async function savePlaceForm(data: FormData): Promise<void> {
  const owner = await requireOwner();
  const city = String(data.get("city") ?? "")
    .trim()
    .slice(0, 80);
  if (city === "") {
    await savePlace(await getDb(), owner, null);
    revalidatePath("/", "layout");
    redirect("/profilo");
  }
  let place = null;
  try {
    const r = await fetch(geocodeUrl(city), { signal: AbortSignal.timeout(4000) });
    place = r.ok ? readGeocode(await r.json()) : null;
  } catch {
    place = null;
  }
  if (!place) redirect("/profilo?luogo=nontrovato");
  await savePlace(await getDb(), owner, place);
  revalidatePath("/", "layout");
  redirect("/profilo?luogo=ok");
}
