// The forms that say a save with no answer and keep what was typed (the audit of 24 Dec; W-279): the
// settings, a new tracker, a food, a ciclo's steps, a blocco, a scheda. As `lost-save.test.ts`.
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { WORDS } from "../../../../packages/kit/src/words";
import { SettingsForm, RackForm, UseRuleForm } from "./account/SettingsForm";
import { TrackerForm } from "./account/TrackerForm";
import { FoodForm } from "./library/FoodForm";
import { BlockComposer } from "./plan/BlockComposer";
import { CycleComposer } from "./plan/CycleComposer";
import { opened, posts, type Seen } from "./test-form";
import { RoutineComposer } from "./training/RoutineComposer";

const seen = vi.hoisted((): Seen => ({}));
vi.mock("react", async (orig) => {
  const { actionHook } = await import("./test-form");
  return { ...(await orig<object>()), useActionState: actionHook(seen) };
});
beforeEach(() => void delete seen.at);

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const page = { title: "Componi", back: { label: "Indietro", href: "/" }, hour: 9 };
type State = { errors: Record<string, string>; n: number; saved?: boolean };
/** Drawn again from what was posted, or left as it is: the form then holds what is typed. */
const FORMS: [string, "drawn again" | "left", () => ReactElement, object][] = [
  [
    "the settings",
    "left",
    () => createElement(SettingsForm, { initial: { heightCm: "178" }, action: lost }),
    { heightCm: "181" },
  ],
  [
    "«Preferiti e disusati»",
    "left",
    () => createElement(UseRuleForm, { initial: { top: "3" }, action: lost }),
    { top: "5" },
  ],
  [
    "the dumbbells",
    "left",
    () => createElement(RackForm, { initial: { rack: "2–10" }, action: lost }),
    { rack: "2–12" },
  ],
  [
    "a new tracker",
    "left",
    () => createElement(TrackerForm, { action: lost }),
    { name: "Mal di testa" },
  ],
  [
    "a food",
    "drawn again",
    () =>
      createElement(FoodForm, {
        initial: {},
        unit: "g",
        isNew: true,
        backHref: "/cibo",
        action: lost,
      }),
    { name: "Avena", kcal: "372", packageSize: "500" },
  ],
  [
    "a ciclo's steps",
    "left",
    () =>
      createElement(CycleComposer, {
        ...page,
        candidates: [],
        initial: [{ key: "s", itemId: null, label: "Riposo" }],
        action: lost,
      }),
    {},
  ],
  [
    "a blocco",
    "left",
    () =>
      createElement(BlockComposer, {
        ...page,
        options: [],
        initial: [{ key: "k", name: "Riso", meta: "", quantity: "1", fam: "food" }],
        action: lost,
      }),
    { "line.0": "2" },
  ],
  [
    "a scheda",
    "left",
    () =>
      createElement(RoutineComposer, {
        ...page,
        exercises: [],
        initial: { name: "", order: [] },
        action: lost,
      }),
    { name: "Spinta" },
  ],
];

describe("a form's save with no answer", () => {
  it.each(FORMS)(
    "%s: said, and what was typed stays (%s)",
    async (_, how, form, typed) => {
      const f = opened(form(), seen);
      for (const k of Object.keys(typed)) expect(f.fields).toHaveProperty([k]);
      const was = (seen.hook as { first: State }).first;
      const next = (await f.save(typed as Record<string, string>)) as State;
      seen.at = next;
      const html = renderToStaticMarkup(form());
      expect(html).toContain(WORDS.form.unanswered);
      // the form's key: the same, and nothing on it is drawn anew
      if (how === "left") expect(next.n).toBe(was.n);
      else expect(posts(html)).toMatchObject(typed);
    },
  );

  it("the settings saved once, then lost: «Salvato» goes", async () => {
    const form = () => createElement(RackForm, { initial: {}, action: lost });
    const f = opened(form(), seen);
    const saved = { errors: {}, values: {}, saved: true, n: 1 };
    seen.at = await f.save({ rack: "2–12" }, saved);
    expect(renderToStaticMarkup(form())).not.toContain("Salvato");
  });
});
