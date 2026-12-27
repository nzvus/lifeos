// «Finisci» before the sheet's own script is here, and with no network (W-237): a session can always end.
import { createElement, type ReactElement } from "react";
import { expect, it, vi } from "vitest";
import { training } from "@/i18n/training";
import { orPlain } from "./finish-plain";

const ask = { busy: false, onBack: vi.fn(), onFinish: vi.fn() };

it("the sheet itself once it is here; nothing while it is on its way", () => {
  const sheet = () => createElement("i");
  expect(orPlain(sheet)).toBe(sheet);
  expect(orPlain(null)(ask)).toBeNull();
});

it("not fetched: the bare question, and it ends the session", () => {
  const { props } = orPlain(undefined)(ask) as ReactElement<Record<string, unknown>>;
  expect(props).toMatchObject({
    open: true,
    question: training.gym.finishAsk,
    verb: training.gym.finish,
  });
  (props["onConfirm"] as () => void)();
  (props["onCancel"] as () => void)();
  expect([ask.onFinish.mock.calls.length, ask.onBack.mock.calls.length]).toEqual([1, 1]);
});
