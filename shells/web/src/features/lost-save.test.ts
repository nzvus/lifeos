// A form's save whose answer never comes (no network, the server down) is said, and what was typed
// stays (the audit of 24 Dec, «a failed save says nothing»; its twins of 26 Dec). The real screens;
// React's form hook alone is the test's.
import { createElement, type ComponentProps, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { kindRegistry } from "@lifeos/core/kinds";
import { WORDS } from "../../../../packages/kit/src/words";
import { entryForm } from "./day/entry-form";
import { EntrySheet } from "./day/EntrySheet";
import { Composer } from "./food/Composer";
import { MovementForm } from "./money/MovementForm";
import { NewObjectForm } from "./objects/NewObjectForm";
import { GoalForm } from "./progress/GoalForm";
import { opened, posts, type Seen } from "./test-form";

const seen = vi.hoisted((): Seen => ({}));
vi.mock("react", async (orig) => {
  const { actionHook } = await import("./test-form");
  return { ...(await orig<object>()), useActionState: actionHook(seen) };
});

const FAILED = WORDS.form.failed;
const lost = () => Promise.reject(new TypeError("Failed to fetch"));
beforeEach(() => void delete seen.at);

type Post = ComponentProps<typeof MovementForm>["action"];
const day = "2026-12-20";
const movement = (action: Post, remove?: () => Promise<void>) =>
  createElement(MovementForm, {
    categories: [],
    initial: { day },
    backHref: "/oggi",
    action,
    ...(remove ? { remove } : {}),
  });
const composer = (action: unknown, over: object = {}) =>
  createElement(Composer, {
    choices: [],
    day,
    dayLabel: "Oggi",
    dayNutrients: null,
    roleBounds: { lunchMin: 660, snackMin: 900, dinnerMin: 1080 } as never,
    initial: { start: "13:00" },
    backHref: "/oggi",
    action: action as ComponentProps<typeof Composer>["action"],
    ...over,
  });
const newObject = {
  title: "Nuovo",
  back: { label: "Elenco", href: "/" },
  fam: "food",
  fields: [{ key: "name", label: "Nome", type: "text" }],
};
const FORMS: [string, (action: Post) => ReactElement, Record<string, string>][] = [
  ["a movement", movement, { amount: "12,50", shop: "Lidl", direction: "in" }],
  [
    "a meal",
    (action) => composer(action),
    { note: "fuori", start: "13:20", lines: '[{"key":"food:x","quantity":"80"}]' },
  ],
  [
    "a saved meal",
    (action) => composer(action, { saved: { name: "" }, initial: {} }),
    { recipeName: "Porridge" },
  ],
  [
    "a meal's estimate",
    (action) => composer(action, { initial: { estimate: "yes" } }),
    { "est.kcal": "650", estName: "Pizza" },
  ],
  [
    "the entry sheet",
    (action) =>
      createElement(EntrySheet, {
        form: entryForm(kindRegistry().get("weigh_in")),
        day,
        dayLabel: "Oggi",
        initial: {},
        closeHref: "/oggi",
        action,
      }),
    { "v.weightKg": "75,6", note: "dopo cena" },
  ],
  [
    "a goal",
    (action) => createElement(GoalForm, { nowKg: null, today: day, action }),
    { value: "72,5" },
  ],
  [
    "a new object",
    (action) =>
      createElement(NewObjectForm, { ...newObject, action } as unknown as ComponentProps<
        typeof NewObjectForm
      >),
    { name: "Avena" },
  ],
];

describe("a form's save with no answer", () => {
  for (const [what, screen, typed] of FORMS)
    it(what + ": said, and what was typed is drawn again", async () => {
      const form = opened(screen(lost), seen);
      for (const k of Object.keys(typed)) expect(form.fields).toHaveProperty([k]);
      seen.at = await form.save(typed);
      const html = renderToStaticMarkup(screen(lost));
      expect(html).toContain(FAILED);
      expect(posts(html)).toMatchObject(typed);
    });

  it("the server opening the day is no failure", async () => {
    const day = Object.assign(new Error(), { digest: "NEXT_REDIRECT;push;/oggi;307;" });
    const form = opened(
      movement(() => Promise.reject(day)),
      seen,
    );
    await expect(form.save({})).rejects.toBe(day);
  });

  it("a movement not deleted: said, and what was typed stays", async () => {
    const save = vi.fn<Post>();
    const form = opened(movement(save, lost), seen);
    seen.at = await form.save({ shop: "Lidl", remove: "yes" });
    const html = renderToStaticMarkup(movement(save, lost));
    expect(html).toContain(FAILED);
    expect(posts(html)["shop"]).toBe("Lidl");
    expect(save).not.toHaveBeenCalled();
  });
});
