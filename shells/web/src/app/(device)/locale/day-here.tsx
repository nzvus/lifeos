"use client";
/**
 * Oggi drawn from the device (ADR-0070, W-237 A2): the day the address names, asked of the worker
 * (`askDay`) and drawn by the server page's own piece (`day-drawn.tsx`). Another day — the strip,
 * a swipe, a link, back and forward — is one more ask and the address changed by history: no page
 * is asked of the server. Drawn again after each write made here, when a sync brings something
 * and when the app is shown again. The weather comes after it (`weather-here.ts`), and so does the
 * sign of what still waits to be sent (`app/device/waits.ts`).
 *
 * When the device cannot draw (not loaded yet, its store taken by a newer tab, failed, nobody
 * signed in, its sync refused) the router asks the server for the same day (`serverWay`), once. When the server does
 * not answer, that move ends as a page load, which the service worker lets through and, failed,
 * answers with this page again: `via` in the address says the server was tried, so it says there
 * is no network and stays: no loop.
 */
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { useRouter } from "next/navigation";
import { Group, heldHere, isHere, Key, Page, Say, Section, useToast } from "@lifeos/kit";
import {
  askDay,
  deviceOn,
  heard,
  isShut,
  localLevel,
  standsAside,
  startDevice,
  syncedMark,
  syncNow,
} from "@lifeos/app/device/start";
import { sayLooks } from "@lifeos/app/device/say-looks";
import { onWaits, waitsNow } from "@lifeos/app/device/waits";
import type { WaterSay } from "@lifeos/app/day/water";
import { Again } from "@/features/day/again";
import type { DayActs } from "@/features/day/day-acts";
import { deviceActs } from "@/features/day/device-acts";
import { watch, waterWrote } from "@/features/day/water-local";
import {
  arrival,
  dayAt,
  KEPT_PAGE,
  serverWay,
  takeMoves,
} from "@/features/shell/day-moves";
import { loadReady, movedHere } from "@/features/shell/timer";
import { common } from "@/i18n/common";
import { DayDrawn, dayLists, type HeldLists } from "../../(app)/oggi/day-drawn";
import type { DayRead } from "../../(app)/oggi/day-load";
import Loading from "../../(app)/loading";
import { useBandHere } from "./band-here";
import { startHere } from "./start-here";
import { useOnline, useWeatherHere } from "./weather-here";

/** The taps made before the live day: their work comes after the page, as `aside-said.ts` does. */
const taps = () => import("@lifeos/app/device/looks");

/**
 * How a day came to be asked: the page load, a move from another page, a move from a day, the
 * browser's back or forward (or «Riprova»), once more.
 */
type How = "load" | "arrive" | "move" | "back" | "again";
/** On his way from day to day, the server is asked for news once in this long. */
const NEWS_MS = 60_000;
type Shown = { d: DayRead; to: string; how: How; from: number };

/** The day's address: the page's own, or the one a move brought after the kept page's `#`. */
function here(): string {
  const { pathname, search, hash, href } = window.location;
  const to = pathname === KEPT_PAGE ? hash.slice(1) : pathname + search;
  if (to && dayAt(to, href)) return to;
  // the switch's own word is read already (`start.ts`)
  return to && dayAt(pathname, href) ? pathname : "/oggi";
}

/** The same actions, each telling once it answered; his hours (`band`), and how one repeats, only read. */
function telling(acts: DayActs, wrote: () => void): DayActs {
  const told = <T,>(value: T): T => {
    if (typeof value === "function")
      return (async (...a: unknown[]) => {
        const answer = (await value(...a)) as unknown;
        wrote();
        return answer;
      }) as T;
    if (typeof value !== "object" || value === null) return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, told(v)])) as T;
  };
  const { band, repeat } = acts;
  return {
    ...told(acts),
    band,
    repeat: repeat && { ...told(repeat), read: repeat.read },
  };
}

export function DayHere({ say }: { say: WaterSay }) {
  const [shown, setShown] = useState<Shown | null>(null);
  const [none, setNone] = useState(false);
  const { say: tell, toast } = useToast();
  const router = useRouter();
  /** The last ask made: an older one that answers later is dropped. */
  const asked = useRef(0);
  /** The address of the day on screen. */
  const drawn = useRef<string | null>(null);
  /** A move on its way: what changed meanwhile is read once it is drawn. */
  const moving = useRef(false);
  const late = useRef(false);
  const again = useRef(() => {});

  const show = useCallback(
    async (to: string, how: How, from = performance.now()) => {
      const at = dayAt(to, window.location.href)!;
      const n = ++asked.current;
      if (how !== "again") moving.current = true;
      // drawn from what is here, at once; what the server has and the device lacks comes after, and
      // the day is drawn again (`heard`, below). A page load's worker asks by itself as it opens.
      if (how === "arrive") syncNow();
      if (how === "move" || how === "back") syncNow(NEWS_MS);
      const now = new Date().toISOString();
      const a = await askDay({ day: at.day, openType: at.openType, now, area: "oggi" });
      if (n !== asked.current) return;
      moving.current = false;
      if ("day" in a) {
        if (how === "move") {
          // the day on screen asked for again is no step back
          if (!isHere(to, window.location.href)) window.history.pushState(null, "", to);
        }
        // come by the kept page's own address, or by a server that did not answer: the day's again
        else if (how !== "again") {
          const own = new URL(to, window.location.href);
          own.searchParams.delete("via");
          if (own.href !== window.location.href)
            window.history.replaceState(null, "", own.pathname + own.search);
        }
        setNone(false);
        drawn.current = to;
        setShown({ d: a.day as DayRead, to, how, from });
        if (late.current) {
          late.current = false;
          again.current();
        }
        return;
      }
      // drawn already: it stays, the next move asks again
      if (how === "again") return;
      const tried = new URLSearchParams(window.location.search).has("via");
      if (navigator.onLine && !(how === "load" && tried)) {
        const way = serverWay(to, window.location.href);
        // what was tapped on the day drawn ahead is done on the server's (`aside-said.ts`)
        if (how === "move") router.push(way);
        else router.replace(way);
      } else if (how === "move") tell(common.net.none);
      else {
        setNone(true);
        void taps().then((it) => it.tapsTold());
      }
    },
    [router, tell],
  );

  useEffect(() => {
    again.current = () => {
      if (moving.current) late.current = true;
      else if (drawn.current) void show(drawn.current, "again");
    };
    // a child's effect runs before the frame's `DeviceStart`: started here too (once)
    if (localLevel() === "oggi") startDevice();
    const from = arrival();
    void show(here(), from === null ? "load" : "arrive", from ?? 0);

    const ends = [
      takeMoves((to) => {
        if (dayAt(to, window.location.href)) return (void show(to, "move"), true);
        if (navigator.onLine) return false;
        tell(common.net.none);
        return true;
      }),
      waterWrote(() => again.current()),
    ];
    // nobody signed in, or another, its sync refused, its worker gone (a newer tab's took the
    // store): the day here would stay old and take no write, so the server draws it; what was
    // written here waits in the outbox
    const leave = () => {
      const aside = (standsAside() || !deviceOn()) && navigator.onLine;
      if (aside) router.replace(serverWay(here(), window.location.href));
      // shut in another tab («Esci»), or turned off there, no network: the diary goes from here too
      const shut = isShut() || !localLevel();
      if (!aside && shut) setNone(true);
      return aside || shut;
    };
    // come by a move, the worker has synced already: its next «synced» may bring something
    let mark = syncedMark();
    let aside = 0;
    ends.push(
      heard((m) => {
        if ("again" in m) return again.current();
        // a day asked for just now gets «off» too: that move goes to the server by itself (`show`)
        if (!("state" in m)) return void (drawn.current && !moving.current && leave());
        const { state } = m;
        if (state.at === "synced") {
          // his rows written elsewhere came in, or his own went out, or one was set aside
          const off = state.aside ?? 0;
          if ((mark !== null && mark !== state.mark) || off > aside) again.current();
          [mark, aside] = [state.mark, off];
        }
        if (state.at === "stopped") leave();
      }),
    );
    const back = () => {
      const { pathname, search, href } = window.location;
      // else he goes back to another page: the router's
      if (dayAt(pathname + search, href)) void show(pathname + search, "back");
    };
    const seen = () => {
      if (document.visibilityState !== "visible") sayLooks();
      else if (!leave()) again.current();
    };
    window.addEventListener("popstate", back);
    window.addEventListener("online", leave);
    // another tab shut it, turned it off, or opened it
    window.addEventListener("storage", leave);
    document.addEventListener("visibilitychange", seen);
    return () => {
      asked.current += 1;
      ends.forEach((end) => end());
      window.removeEventListener("popstate", back);
      window.removeEventListener("online", leave);
      window.removeEventListener("storage", leave);
      document.removeEventListener("visibilitychange", seen);
    };
  }, [router, show, tell]);

  useLayoutEffect(() => {
    if (!shown || shown.how === "again") return;
    // what was tapped before the page was alive, now that it is; on today, the day tapped
    const main = document.querySelector("main");
    if (main && shown.d.date === shown.d.today)
      void taps().then((it) => it.tapsMade(main));
    if (shown.how === "load") {
      setTimeout(sayLooks);
      return void window.requestAnimationFrame(loadReady);
    }
    // as a move between pages: from its top; back, the browser puts it where it was
    if (shown.how === "move") window.scrollTo(0, 0);
    movedHere(shown.from);
  }, [shown]);

  const redraw = useCallback(() => again.current(), []);
  const band = useBandHere(redraw);
  // the water written here even while its box is shut in the timeline: the dock's two glasses
  const day = shown?.d.water ? shown.d.date : null;
  useEffect(() => (day ? watch(day, say, redraw) : undefined), [day, say, redraw]);
  const online = useOnline();
  const acts = useMemo(() => {
    const start = (key: string, made?: string) =>
      startHere(key, (to) => router.push(to), made);
    // with no network the add offers no session: only the server's page trains it
    const all = online
      ? { ...deviceActs, add: { ...deviceActs.add, start } }
      : deviceActs;
    return telling(all, redraw);
  }, [online, redraw, router]);
  const weather = useWeatherHere(shown?.d ?? null);
  const waits = useSyncExternalStore(onWaits, waitsNow, () => 0);
  const lists = useMemo(() => {
    if (!shown) return null;
    const all = Object.entries(dayLists(shown.d, acts, say));
    return Object.fromEntries(
      all.map(([name, list]) => [name, heldHere<unknown>(list)]),
    ) as HeldLists;
  }, [shown, acts, say]);

  const retry = async () => {
    await taps().then(
      (it) => it.tapsAgain(),
      () => {},
    );
    // a worker that ended starts only with the page, and with no network this one is the device's own
    // eslint-disable-next-line lifeos/no-page-load -- nothing is sent: `sw.js` answers it
    if (!deviceOn() && !navigator.onLine) window.location.reload();
    else void show(here(), "back");
  };
  if (none)
    return (
      <Page>
        <Section ground="none" first>
          <Say as="empty">{common.net.none}</Say>
          <Group flow="keys">
            <Key rank="do" onPress={() => void retry()}>
              {common.verbs.retry}
            </Key>
          </Group>
        </Section>
      </Page>
    );
  if (!shown || !lists)
    return (
      <>
        {/* the day drawn ahead, put here by the service worker (`painted.ts`): the live one takes
            its place in one step; React leaves what it finds in it */}
        <div
          id="lifeos-early"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: "" }}
        />
        <Loading />
      </>
    );
  return (
    <Again value={redraw}>
      <DayDrawn
        // another address is another page, as the server's: nothing open or typed comes along
        key={shown.to + " " + shown.d.date}
        d={shown.d}
        lists={lists}
        actions={acts}
        acts={acts}
        weather={weather}
        waits={waits}
        arrived={null}
        // as the server's page: not on a day to come
        band={shown.d.date <= shown.d.today && band.day}
      />
      {band.start}
      {toast}
    </Again>
  );
}
