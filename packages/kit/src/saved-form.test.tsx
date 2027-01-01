// A plain form or a key of its own whose save has no answer, or is refused, says so, and what was
// typed stays (the audit of 24 Dec; W-279): never React's own form action, which empties the fields.
import type { ReactElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("react", async (orig) => ({
  ...(await orig<object>()),
  ...(await import("./test-react")).react,
}));

import { Group } from "./Frame";
import { Key } from "./Press";
import { SavedForm } from "./SavedForm";
import { storedOnce } from "./saving";
import { draw, find, leave, page } from "./test-react";
import { WORDS } from "./words";

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
type Send = (data: FormData) => Promise<void>;
type Drawn = ReactElement<Parameters<typeof SavedForm>[0]>;
const FORMS: Record<string, (send: Send) => ReactElement> = {
  "a key of its own": (send) => Key({ does: send, children: "Uniscili" }),
  "a group that is a form": (send) => Group({ flow: "line", send, children: "Città" }),
};

beforeEach(() => {
  vi.stubGlobal("window", page);
  vi.stubGlobal("document", page);
  vi.stubGlobal("FormData", class {});
});
afterEach(() => {
  leave();
  vi.unstubAllGlobals();
});

describe.each(Object.entries(FORMS))("%s", (_, made) => {
  const now = (send: Send) =>
    draw(() => {
      const el = made(send) as Drawn;
      expect(el.type).toBe(SavedForm);
      return SavedForm(el.props);
    });
  const says = (send: Send) => find(now(send), (p) => "text" in p)["text"];
  const submit = async (send: Send) => {
    const prevented = vi.fn();
    const on = find(now(send), (p) => !!p["onSubmit"])["onSubmit"] as (e: object) => void;
    on({ preventDefault: prevented, currentTarget: {} });
    await new Promise((r) => setTimeout(r));
    expect(prevented).toHaveBeenCalled();
  };

  it("no answer: said; stored after, no longer", async () => {
    await submit(lost);
    expect(says(lost)).toBe(WORDS.form.unanswered);
    const save = vi.fn(async () => {});
    await submit(save);
    expect(save).toHaveBeenCalledOnce();
    expect(says(save)).toBe("");
  });

  it("sent again with the same id while its answer is lost, a new one after", async () => {
    const ids: unknown[] = [];
    const send = (then: () => Promise<void>) => (_: FormData, made?: string) => {
      ids.push(made);
      return then();
    };
    const to = Object.assign(new Error("to"), { digest: "NEXT_REDIRECT;push;/;307;" });
    await submit(send(lost));
    await submit(send(async () => {}));
    await submit(send(async () => {}));
    expect(ids[0]).toEqual(expect.any(String));
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[1]);
    // the server sends to another page: stored too
    const made = { current: "" };
    await expect(storedOnce(made, () => Promise.reject(to), vi.fn())).rejects.toBe(to);
    expect(made.current).toBe("");
  });
});
