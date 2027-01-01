// The pieces a page is made of give the very markup the pages wrote by hand on
// 23 Dec: the look that is live does not move. What a page of the made-up account never shows
// (a row half swiped, a toast with two ways out, a photo asked for) is held here.
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  BareField,
  Choices,
  FactRow,
  Group,
  Key,
  KeyToast,
  LineCells,
  OnRail,
  Page,
  Say,
  Section,
  SheetInline,
  SwipeRow,
} from "./index";

const html = (n: ReactNode) => renderToStaticMarkup(<>{n}</>);

describe("a page and what holds its things", () => {
  it.each<[ReactNode, string]>([
    [<Page>a</Page>, '<main class="k-page has-bd">a</main>'],
    [<Page still>a</Page>, '<main class="k-page">a</main>'],
    [<Page running="train">a</Page>, '<main class="k-page k-liverun fam-train">a</main>'],
    [
      <Section title="Peso">a</Section>,
      '<section class="k-section g3" aria-label="Peso"><h2>Peso</h2>a</section>',
    ],
    [
      <Section title="Energia" aside="da dove" holds="words" />,
      '<section class="k-section" aria-label="Energia"><h2>Energia <span class="k-meta">da dove</span></h2></section>',
    ],
    [
      <Section ground="none" first>
        a
      </Section>,
      '<div class="k-block g3 k-top">a</div>',
    ],
    [
      <Section ground="live" label="La sessione">
        a
      </Section>,
      '<section class="k-liveground" aria-label="La sessione">a</section>',
    ],
    [<Group holds="words">a</Group>, '<div class="k-stack g1">a</div>'],
    [<Group flow="wrap">a</Group>, '<div class="k-line g2 wrap">a</div>'],
    [
      <Group send={{ get: "/profilo/csv" }} holds="words">
        a
      </Group>,
      '<form class="k-stack g1" action="/profilo/csv" method="get">a</form>',
    ],
    [
      <Group flow="fold" label="Altri valori">
        a
      </Group>,
      '<details class="k-fold" open=""><summary>Altri valori</summary>a</details>',
    ],
  ])("%#", (piece, was) => expect(html(piece)).toBe(was));
});

describe("words, keys and fields", () => {
  it.each<[ReactNode, string]>([
    [<Say as="help">a</Say>, '<p class="k-help">a</p>'],
    [
      <Say as="help" inline>
        a
      </Say>,
      '<span class="k-help">a</span>',
    ],
    [
      <Say as="refused" now="alert">
        a
      </Say>,
      '<p class="k-kinerr" role="alert">a</p>',
    ],
    [
      <Say as="help" list={["Petto"]} />,
      '<ul class="k-help" style="margin:0;padding-left:18px"><li>Petto</li></ul>',
    ],
    [<Say as="waiting" />, '<div class="k-skel card" aria-busy="true"></div>'],
    [<Key href="/x">a</Key>, '<a class="k-btn secondary" href="/x">a</a>'],
    [
      <Key rank="main" sends busy={false}>
        a
      </Key>,
      '<button type="submit" class="k-btn primary" aria-busy="false">a</button>',
    ],
    [
      <Key busy={false} onFile={() => {}}>
        a
      </Key>,
      '<label class="k-btn secondary" aria-busy="false">a<input type="file" accept="image/*" hidden=""/></label>',
    ],
    [
      <Choices options={[{ key: "a", label: "A", on: true }]} />,
      '<div class="k-chips"><button type="button" class="k-chip" aria-pressed="true">A</button></div>',
    ],
    [
      <BareField beside label="Città" name="city" start="Bologna" />,
      '<input class="k-text" aria-label="Città" style="flex:1;min-width:0" name="city" value="Bologna"/>',
    ],
  ])("%#", (piece, was) => expect(html(piece)).toBe(was));
});

describe("what no page of the made-up account shows", () => {
  const finger = {
    down: () => {},
    move: () => {},
    up: () => {},
    drag: { current: null },
  };
  const ref = { current: null };
  it("a row half swiped says what the uncovered side does", () => {
    expect(
      html(
        <SwipeRow
          ref={ref}
          by={-60}
          under={{ right: "Fatto", left: "Elimina" }}
          part="7"
          label="Cena: Canc per eliminare"
          onRemove={() => {}}
          finger={finger}
        >
          a
        </SwipeRow>,
      ),
    ).toBe(
      '<div class="k-swipe moving" data-part="7" tabindex="0" aria-label="Cena: Canc per eliminare" aria-keyshortcuts="Delete"><span class="under" aria-hidden="true">Elimina</span><div class="over" style="transform:translateX(-60px)">a</div></div>',
    );
  });

  it("a proposed row at rest cannot be taken away", () => {
    expect(
      html(
        <SwipeRow
          ref={ref}
          by={0}
          under={{ right: undefined, left: "Elimina" }}
          finger={finger}
        >
          a
        </SwipeRow>,
      ),
    ).toBe(
      '<div class="k-swipe" tabindex="0"><span class="under" aria-hidden="true">Elimina</span><div class="over">a</div></div>',
    );
  });

  it("a toast shows each way out it is given (PAT-21)", () => {
    const keys = ["Mangia tutto", "Annulla"].map((label) => ({ label, onPress() {} }));
    expect(
      html(
        <SheetInline value>
          <KeyToast stamp={1} text="Tolto" keys={keys} />
        </SheetInline>,
      ),
    ).toBe(
      '<div class="k-toastbar"><div class="k-toast" role="status"><span>Tolto</span><button type="button" class="k-btn link">Mangia tutto</button><button type="button" class="k-btn link">Annulla</button></div></div>',
    );
  });

  it("a line offered stands in the cells of the line it becomes (Q-291 (a))", () => {
    expect(html(<LineCells name="Mandorle" value="20 g" />)).toBe(
      '<span class="k-itable voted" role="table"><span class="k-irow" role="row"><span class="k-iname" role="cell"><span class="k-clip">Mandorle</span></span><span class="k-iqty" role="cell"><span class="k-iamount fixed">20 g</span></span><span class="k-ivoto" role="cell"></span></span></span>',
    );
  });

  it("a fact with an address is a link, the others stand as they were (BD-44)", () => {
    expect(
      html(
        <FactRow
          label="L’ultimo giorno"
          facts={[
            { key: "steps", label: "Passi", shown: "6.000", href: "/oggi" },
            { key: "day", label: "Giorno", shown: "Mer 16" },
          ]}
        />,
      ),
    ).toBe(
      '<div class="k-hrow k-kinrow k-facts" role="group" aria-label="L’ultimo giorno"><a data-f="steps" class="k-fact k-plain" href="/oggi"><span class="k-factlabel">Passi</span><span class="k-factv">6.000</span></a><span data-f="day" class="k-fact"><span class="k-factlabel">Giorno</span><span class="k-factv">Mer 16</span></span></div>',
    );
  });

  it("the rail's clock is wide when its hours show (VIS-60)", () => {
    expect(
      html(
        <OnRail as="clock" wide>
          a
        </OnRail>,
      ),
    ).toBe('<div class="k-railed wide">a</div>');
  });
});
