// W-281, DT-67: when the phone's ring is booked and taken away, on a made-up page and hand.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RingHand } from "@lifeos/app/device/ring";

const fake = vi.hoisted(() => ({ path: "/", effect: () => {} }));
vi.mock("next/navigation", () => ({ usePathname: () => fake.path }));
vi.mock("react", () => ({ useEffect: (run: () => void) => (fake.effect = run) }));

const GYM = "/corpo/sessione/1";
const T0 = 1_800_000_000_000;
const END = T0 + 90_000;

let calls: string[] = [];
let ok = true;
let kept: { endAt: number | null; visible: boolean; url: string } | null = null;
let reads = 0;
let read = async () => kept && new Response(JSON.stringify(kept));
let ears = new Map<string, Set<() => void>>();
const page = { pathname: GYM };
const view = {
  visibilityState: "visible",
  addEventListener: (k: string, f: () => void) =>
    void (ears.get(k) ?? ears.set(k, new Set()).get(k)!).add(f),
  removeEventListener: (k: string, f: () => void) => void ears.get(k)?.delete(f),
};

const hand: RingHand = {
  at: async ({ endAt, url }) => (
    calls.push(`at ${endAt - T0} ${url}`),
    { ok, may: true }
  ),
  cancel: async () => (calls.push("cancel"), { ok }),
  allow: async () => (calls.push("allow"), { ok, may: true }),
};
const fire = (k: string) => [...(ears.get(k) ?? [])].forEach((f) => f());
const said = () => calls.splice(0);
/** What is due at once, no timer run: the reads and the calls. */
const settle = () => vi.advanceTimersByTimeAsync(0);
const later = (ms = 2000) => vi.advanceTimersByTimeAsync(ms);
const note = (endAt: number | null, visible = true) =>
  (kept = { endAt, visible, url: GYM });

let look: (h: RingHand) => void;
async function go(path: string) {
  page.pathname = path;
  look(hand);
  await settle();
}
async function show(state: "visible" | "hidden") {
  view.visibilityState = state;
  fire("visibilitychange");
  await settle();
}

beforeEach(async () => {
  vi.useFakeTimers({ now: T0 });
  vi.resetModules();
  calls = [];
  ok = true;
  kept = null;
  reads = 0;
  read = async () => kept && new Response(JSON.stringify(kept));
  ears = new Map();
  page.pathname = GYM;
  view.visibilityState = "visible";
  vi.stubGlobal("document", view);
  vi.stubGlobal("location", page);
  vi.stubGlobal("caches", {
    match: (key: string, o: { cacheName: string }) => {
      expect([key, o.cacheName]).toEqual(["/__pausa-state", "pausa"]);
      reads++;
      return read();
    },
  });
  ({ look } = await import("./ring"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the phone's ring at a pausa's end (W-281, DT-67)", () => {
  it("the page hides with a pausa running: booked at once, with no timer, and only once", async () => {
    note(END);
    await go(GYM);
    expect(said()).toEqual(["cancel", "allow"]);
    await show("hidden");
    expect(said()).toEqual([`at 90000 ${GYM}`]);
    await later();
    expect(said()).toEqual([]);
  });

  it("an end that moved is booked again; back on the gym it is taken away", async () => {
    note(END);
    await go(GYM);
    await show("hidden");
    said();
    await show("visible");
    expect(said()).toEqual(["cancel"]);
    note(END + 15_000);
    await show("hidden");
    expect(said()).toEqual([`at 105000 ${GYM}`]);
  });

  it("Oggi with the pausa running books, and the phone put to sleep there keeps it", async () => {
    note(END);
    await go(GYM);
    said();
    note(END, false);
    await go("/oggi");
    expect(said()).toEqual([`at 90000 ${GYM}`]);
    await show("hidden");
    await show("visible");
    await later();
    expect(said()).toEqual([]);
    await go(GYM);
    expect(said()).toEqual(["cancel"]);
  });

  it("a page loaded anywhere looks at the note again", async () => {
    note(END, false);
    await go("/oggi");
    expect(said()).toEqual([`at 90000 ${GYM}`]);
  });

  it("no pausa, or one ended before this page: no ring stays booked", async () => {
    await show("hidden");
    note(null);
    await go("/oggi");
    expect(said()).toEqual(["cancel"]);
    await later();
    expect(said()).toEqual([]);
  });

  it("an end long past, on a page just loaded, is cancelled", async () => {
    note(T0 - 1);
    await go("/oggi");
    expect(said()).toEqual(["cancel"]);
  });

  it("the ring that just rang is not taken away, till the gym is back", async () => {
    note(END);
    await vi.advanceTimersByTimeAsync(89_900);
    await go("/oggi");
    expect(said()).toEqual([`at 90000 ${GYM}`]);
    await later(); // the later looks find the end past
    await show("hidden");
    expect(said()).toEqual([]);
    await show("visible");
    await go(GYM);
    expect(said()).toEqual(["cancel"]);
  });

  it("the race: the gym's note, written after the page left, undoes a wrong ring", async () => {
    note(END);
    await go("/oggi");
    expect(said()).toEqual([`at 90000 ${GYM}`]);
    note(null, false); // the sessione was finished, its note came late
    await later(300);
    expect(said()).toEqual(["cancel"]);
  });

  it("the race: an older look that ends last says nothing", async () => {
    note(END);
    let answer = (_: Response) => {};
    const slow = new Promise<Response>((done) => (answer = done));
    read = () => slow;
    await go("/oggi");
    read = async () => new Response(JSON.stringify(note(null)));
    await go("/corpo");
    expect(said()).toEqual(["cancel"]);
    answer(new Response(JSON.stringify({ endAt: END, url: GYM })));
    await settle();
    expect(said()).toEqual([]);
  });

  it("the permission: at the pausa's first tap in the gym, once a page load, nowhere else", async () => {
    note(null);
    await go(GYM);
    note(END);
    await go("/oggi");
    fire("pointerup");
    await later();
    expect(calls).not.toContain("allow");
    note(null);
    await go(GYM);
    said();
    fire("pointerup");
    note(END); // written after the tap
    await later();
    expect(said()).toEqual(["allow"]);
    const before = reads;
    fire("pointerup");
    await later();
    expect(reads).toBe(before);
    await show("hidden");
    await show("visible");
    expect(said()).toEqual([`at 90000 ${GYM}`, "cancel"]);
  });

  it("a call the phone did not take is made again at the next look", async () => {
    note(END, false);
    ok = false;
    await go("/oggi");
    ok = true;
    await later(300);
    expect(said()).toEqual([`at 90000 ${GYM}`, `at 90000 ${GYM}`]);
    await later();
    expect(said()).toEqual([]);
  });

  it("a note that cannot be read changes nothing", async () => {
    note(END, false);
    await go("/oggi");
    said();
    read = async () => Promise.reject(new Error("no cache"));
    await show("hidden");
    await later();
    expect(said()).toEqual([]);
  });
});

describe("the piece in the layouts", () => {
  it("no hand: no listener, no read", async () => {
    const { RingStart } = await import("./Ring");
    RingStart();
    fake.effect();
    await later();
    expect([ears.size, reads]).toEqual([0, 0]);
  });

  it("with the hand it looks at each address", async () => {
    vi.stubGlobal("Capacitor", { Plugins: { Ring: hand } });
    note(END, false);
    page.pathname = "/oggi";
    const { RingStart } = await import("./Ring");
    RingStart();
    fake.effect();
    await vi.waitFor(() => expect(calls).toEqual([`at 90000 ${GYM}`]));
  });
});
