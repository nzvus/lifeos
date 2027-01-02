/**
 * Oggi drawn ahead (W-237; ADR-0070): the day's own HTML for the hours to come, kept beside the
 * store, so the service worker puts it in the page (`shells/web/public/sw.js`) and it is on
 * screen before any script of the app has run. The live day then takes its place in one step
 * (`(device)/locale/day-here.tsx`).
 *
 * Why what is shown is right — argued from: (P1) the day's HTML is a function of its rows, the
 * minute, the levels left open (`looks`) and the build's code; (P2) the file is emptied, on the
 * disk, before any write that may change those rows is sent (`answers.ts` P2, the same call), so
 * a kill at any moment leaves it true or empty; (P3) a stretch of minutes holds only where the
 * tree is the same at both its ends and at each hour between, and what changed among those
 * (the time now, a score) keeps its place, unseen, until the live day says it, or, a height that
 * grows with the minute (an empty stretch of the day), has the minute's own; (P4) the page
 * itself checks its own minute, its levels and that the diary is not shut before it is seen; the
 * file says its build, and goes with no other. Outside a stretch: the page as without this file.
 *
 * On the disk: the index's length twice (the second its complement), the index (JSON), then the
 * fragments. The length is written last. Node-free.
 */
import type { FileHandle } from "./answers";
import { KEPT_TAPS, OPENS, TAPS, type Looks } from "./looks";
import { NOTES } from "./notes";

/** A day drawn to HTML; null: this one is not drawn ahead. */
export type Draw = (day: unknown, looks: Looks) => string | null;
/** From `from` to `to` (ms): `size` bytes at `at` after the index. */
export type Part = { from: number; to: number; at: number; size: number };
export type Index = {
  /** The worker that drew it: the build's own address. */
  build: string;
  looks: string;
  /** The page's clock less the worker's, in ms. */
  ahead: number;
  parts: Part[];
};

let load: (() => Promise<Draw>) | null = null;
/** The shell's drawing, handed over once by the worker's entry; read only when first needed. */
export function setDraw(from: (() => Promise<Draw>) | null): void {
  load = from;
}

const HEAD = 8;
const encoder = new TextEncoder();

export class PaintedFile {
  private index: Index | null = null;
  private empty = false;

  constructor(
    private readonly file: FileHandle,
    private readonly build: string,
  ) {}

  /** What a worker before this one left; another build's, or a cut one, is emptied. */
  read(): Index | null {
    const at = new Uint32Array(2);
    const got = this.file.read(new Uint8Array(at.buffer), { at: 0 });
    const [length, check] = [at[0]!, at[1]!];
    if (got === HEAD && length > 0 && check === ~length >>> 0)
      try {
        const body = new Uint8Array(length);
        this.file.read(body, { at: HEAD });
        const index = JSON.parse(new TextDecoder().decode(body)) as Index;
        if (index.build === this.build) return (this.index = index);
      } catch {
        // cut: emptied below
      }
    this.drop();
    return null;
  }

  /** Emptied on the disk, before it answers: called before a write is sent. */
  drop(): void {
    this.index = null;
    if (this.empty) return;
    this.file.write(new Uint8Array(HEAD), { at: 0 });
    this.file.flush();
    this.empty = true;
  }

  /** What it holds now. */
  held = () => this.index;

  write(
    it: Omit<Index, "build" | "parts">,
    parts: { from: number; to: number; html: string }[],
  ) {
    this.drop();
    const bodies = parts.map((p) => encoder.encode(p.html));
    let at = 0;
    const index: Index = {
      ...it,
      build: this.build,
      parts: parts.map(({ from, to }, n) => {
        const size = bodies[n]!.length;
        at += size;
        return { from, to, at: at - size, size };
      }),
    };
    const says = encoder.encode(JSON.stringify(index));
    this.file.truncate(HEAD + says.length + at);
    this.file.write(says, { at: HEAD });
    index.parts.forEach((p, n) =>
      this.file.write(bodies[n]!, { at: HEAD + says.length + p.at }),
    );
    this.file.flush();
    // from here on it may say something: were the next line cut in two, `drop` still empties it
    this.empty = false;
    this.index = index;
    const length = says.length;
    this.file.write(new Uint8Array(new Uint32Array([length, ~length >>> 0]).buffer), {
      at: 0,
    });
    this.file.flush();
  }

  close(): void {
    this.file.close();
  }
}

/** The HTML in its tags and texts. */
const cut = (html: string) => html.match(/<[^>]*>|[^<]+/g) ?? [];
/** What of a tag may not change under the eye: its name and its classes. */
const bone = (tag: string) =>
  /^<[\w/!-]+/.exec(tag)![0] + (/ class="[^"]*"/.exec(tag)?.[0] ?? "");
const TALL = /height:([\d.]+)px/;
/** The tree of a drawing: equal, one lies over the other. */
export const treeOf = (html: string) =>
  cut(html)
    .map((t) => (t.startsWith("<") ? bone(t) : ""))
    .join("");

/** An element that changed only by its colours or its place holds at most this much, to be hid. */
const SMALL = 40;
/** A group this small goes unseen with the text in it: its width moves what is beside it. */
const GROUP = 16;
const VOID = /^<(area|br|col|hr|img|input|link|meta|source|wbr|!--)\b|^<!--|\/>$/;
const LATE = " data-late";

/**
 * One drawing for a whole stretch: the first of these (all of one tree), each element whose text
 * or shape is not the same in all of them marked, to keep its place unseen; one that only grows
 * has its height at each of them, for the page to set its own minute's (`GROWN`).
 */
export function steady(seen: { ms: number; html: string }[]): string {
  const all = seen.map((s) => cut(s.html));
  const [first, ...others] = all;
  const tokens = [...first!];
  const late = new Set<number>();
  /** The open tags around the place read, and where each began. */
  const open: number[] = [];
  const ends = new Map<number, number>();
  const differs = (n: number) => others.some((o) => o[n] !== first![n]);
  const own: number[] = [];
  /** The two pieces around each text that differs, the wider first. */
  const texts: number[][] = [];
  const grown: number[] = [];
  first!.forEach((t, n) => {
    if (!t.startsWith("<")) {
      if (differs(n) && open.length) texts.push(open.slice(-2));
      return;
    }
    if (t.startsWith("</")) return void ends.set(open.pop()!, n);
    if (differs(n)) {
      if (new Set(all.map((o) => o[n]!.replace(TALL, ""))).size === 1) grown.push(n);
      else own.push(n);
    }
    if (VOID.test(t)) ends.set(n, n);
    else open.push(n);
  });
  for (const around of texts)
    late.add(around.find((n) => ends.get(n)! - n <= GROUP) ?? around.at(-1)!);
  // a great piece (the card's sky) stays: its hue is a minute's, its words are not
  for (const n of own) if ((ends.get(n) ?? n) - n <= SMALL) late.add(n);
  for (const n of late) tokens[n] = tokens[n]!.replace(/^<[\w-]+/, (m) => m + LATE);
  for (const n of grown) {
    const at = seen.map((s, k) => s.ms + " " + TALL.exec(all[k]![n]!)?.[1]).join();
    tokens[n] = tokens[n]!.replace(/^<[\w-]+/, (m) => m + ` data-minutes="${at}"`);
  }
  return tokens.join("");
}

const MIN = 60_000;
/** Apart less than this, two trees leave the minutes between them to the live day. */
const FINE = 5 * MIN;
const STEP = 60 * MIN;
/** How far ahead: the next morning is in it. */
export const AHEAD = 26 * STEP;
/** A drawing that reaches this far is left as it is. */
const ENOUGH = 14 * STEP;

/**
 * The stretches from `from` to `until`: drawn at each hour, and between two that differ halved
 * until `FINE`. Null: stopped (`at` answered null), nothing is to be kept.
 */
export async function stretches(
  from: number,
  until: number,
  at: (ms: number) => Promise<string | null>,
): Promise<{ from: number; to: number; html: string }[] | null> {
  type Seen = { ms: number; html: string; tree: string };
  const look = async (ms: number): Promise<Seen | null> => {
    const html = await at(ms);
    return html === null ? null : { ms, html, tree: treeOf(html) };
  };
  const out: Seen[][] = [];
  const first = await look(from);
  if (!first) return null;
  out.push([first]);
  /** What lies after `a`, up to `b`; false: stopped. */
  const between = async (a: Seen, b: Seen): Promise<boolean> => {
    if (a.tree === b.tree) return (out.at(-1)!.push(b), true);
    if (b.ms - a.ms <= FINE) return (out.push([b]), true);
    const half = await look(a.ms + Math.round((b.ms - a.ms) / 2 / MIN) * MIN);
    return !!half && (await between(a, half)) && between(half, b);
  };
  for (let last = first; last.ms < until;) {
    const next = await look(Math.min(last.ms + STEP, until));
    if (!next || !(await between(last, next))) return null;
    last = next;
  }
  return out
    .filter((s) => s.length > 1)
    .map((s) => ({
      from: s[0]!.ms,
      to: s.at(-1)!.ms,
      html: steady(s),
    }));
}

/** One text for the same looks, whatever their order. */
export const looksText = (it: Looks) =>
  JSON.stringify(Object.entries(it).sort(([a], [b]) => (a < b ? -1 : 1)));

/**
 * What stands above the drawing in the page, run as it is read and before it is seen: with any
 * doubt it is not shown and the page waits as before (P4). A tap on it is noted, by its place
 * among the page's and its name, and done once the live day stands (`tapsMade`); after those a page
 * closed too soon left. Heard at the window, the first to know: React listens on the document, and
 * while it brings the page to life it stops a tap it cannot place yet, so none came down to the day.
 */
export const guard = (from: number, to: number, looks: string) =>
  `<style>#lifeos-early:not([hidden])+main{display:none}#lifeos-early [data-late]{visibility:hidden}</style>` +
  `<script>(function(d){try{var s=localStorage,n=Date.now(),l=[];for(var i=0;i<s.length;i++){var k=s.key(i);if(k.indexOf("lifeos.level.")===0||k==="lifeos.oggi.filters")l.push([k,s.getItem(k)])}l.sort(function(a,b){return a[0]<b[0]?-1:1});` +
  `if(n<${from}||n>${to}||JSON.stringify(l)!==${JSON.stringify(looks).replace(/</g, "\\u003c")}||s.getItem("lifeos.locale")!=="oggi"||s.getItem("lifeos.locale.out")||(s.getItem("lifeos.locale.refused")&&navigator.onLine)||matchMedia("(display-mode: standalone)").matches)throw 0;` +
  `var S=${JSON.stringify(NOTES)},N=window.lifeosNotes=window.lifeosNotes||new Promise(function(r){var q=indexedDB.open(S,1);q.onupgradeneeded=function(){q.result.createObjectStore(S)};q.onsuccess=function(){r(q.result)};q.onerror=function(){r(null)}}).catch(function(){}),K=${JSON.stringify(KEPT_TAPS)},t=window.lifeosTaps=JSON.parse(s.getItem(K)||"[]");window.addEventListener("click",function(e){if(!d.contains(e.target))return;e.preventDefault();e.stopPropagation();var b=e.target.closest(${JSON.stringify(TAPS)});if(!b)return;var m=function(x){return x.getAttribute("aria-label")||x.textContent},a=[].filter.call(d.querySelectorAll(${JSON.stringify(TAPS)}),function(x){return m(x)===m(b)});var x=[m(b),a.indexOf(b),a.length,Date.now(),!b.matches(${JSON.stringify(OPENS)}),crypto.randomUUID()];t.push(x);if(!x[4])return;N.then(function(b){if(!b)return;var w=b.transaction(S,"readwrite");w.objectStore(S).put({list:K,at:x[3],what:x},x[5]);w.commit()}).catch(function(){});s.setItem(K,JSON.stringify(t.filter(function(x){return x[4]})))},true);` +
  `d.addEventListener("focusin",function(e){e.target.blur()})}catch(e){d.hidden=true}})(document.currentScript.parentNode)</script>`;

/**
 * After the drawing: each height that grows, at this minute. `data-minutes` is this file's alone:
 * read by a name the kit's tiles bear too (`data-grow`), it threw, and no height after it was set.
 */
export const GROWN =
  `<script>(function(d){var n=Date.now();d.querySelectorAll("[data-minutes]").forEach(function(e){var p=e.dataset.minutes.split(",").map(function(x){return x.split(" ").map(Number)}),i=1;while(i<p.length-1&&p[i][0]<n)i++;` +
  `var a=p[i-1],b=p[i];e.style.height=a[1]+(b[1]-a[1])*(n-a[0])/(b[0]-a[0])+"px"})})(document.currentScript.parentNode)</script>`;

type Painting = {
  file: PaintedFile;
  /** Oggi as at this minute, in its turn among the page's asks; null: not to be read now. */
  read: (now: Date) => Promise<unknown>;
  /** The page's clock less the worker's; null: no day was asked of this worker. */
  ahead: () => number | null;
};

/** Draws the hours to come once nothing is written for a while, a minute at a time. */
export class Painter {
  private looks: Looks | null = null;
  /** Another number after each write: a drawing begun before it is not kept. */
  private writes = 0;
  private ended = false;
  private running: Promise<void> | null = null;
  constructor(private readonly it: Painting) {}

  /** The page's levels, told as it starts and as it hides. */
  look(looks: Looks): void {
    this.looks = looks;
  }

  /** Before a write that may change the day. */
  drop(): void {
    this.writes += 1;
    this.it.file.drop();
  }

  /** Drawn now, unless what is kept is this and reaches far; one at a time. */
  paint(): Promise<void> {
    return (this.running ??= this.all()
      .catch(() => {})
      .finally(() => (this.running = null)));
  }

  private async all(): Promise<void> {
    const { file, read } = this.it;
    const [from, ahead, looks] = [load, this.it.ahead(), this.looks];
    // a filter left on is the page's alone to draw
    if (!from || ahead === null || !looks || looks["lifeos.oggi.filters"]) return;
    const now = Math.floor((Date.now() + ahead) / MIN) * MIN;
    const text = looksText(looks);
    const had = file.held();
    if (had?.looks === text && (had.parts.at(-1)?.to ?? 0) - now >= ENOUGH) return;
    const at = this.writes;
    const draw = await from();
    const stands = () => !this.ended && this.writes === at;
    const got = await stretches(now, now + AHEAD, async (ms) => {
      // a tap that came meanwhile goes first: a message is heard only between two tasks
      await new Promise((r) => setTimeout(r));
      if (!stands()) return null;
      const day = await read(new Date(ms));
      return day && stands() ? draw(day, looks) : null;
    });
    if (!got?.length || !stands()) return;
    file.write(
      { looks: text, ahead },
      got.map((p) => ({ ...p, html: guard(p.from, p.to, text) + p.html + GROWN })),
    );
  }

  /** Nothing is written from now on: the store is closing. */
  end(): void {
    this.ended = true;
  }
}
