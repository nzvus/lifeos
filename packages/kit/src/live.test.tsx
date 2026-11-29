import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ClockKey, LiveFoot, LiveStrip } from "./Live";

const tap = () => {};

describe("A live activity's control (PAT-63: over the ground what informs, under it the keys)", () => {
  it("the strip: the count as a tile, one segment per part as wide as its share, the one of now marked, the way out a key", () => {
    const html = renderToStaticMarkup(
      <LiveStrip
        label="La sessione"
        count={{ label: "serie", shown: "10 di 27" }}
        parts={[
          { key: "a", hue: "chest", size: 3, done: 1 },
          { key: "b", hue: "shoulders", size: 4, done: 0.25, now: true },
          { key: "c", size: 2, done: 0, off: true },
        ]}
        out={{ label: "Finisci", onClick: tap }}
      />,
    );
    expect(html).toContain('aria-label="serie 10 di 27"');
    expect(html.match(/--n:/g)).toHaveLength(3);
    expect(html).toContain('class="mu-shoulders now" style="--n:4;--v:25%"');
    expect(html).toContain('class=" off"');
    // only the way out is tapped: the count and the segments are read
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(html).toContain(">Finisci<");
    expect(
      renderToStaticMarkup(
        <LiveStrip label="x" count={{ label: "serie", shown: "27 di 27" }} parts={[]} />,
      ),
    ).not.toContain("<button");
  });

  it("the strip's second line (his §20): the part of now by name in its colour, the time left — read, never tapped", () => {
    const html = renderToStaticMarkup(
      <LiveStrip
        label="La sessione"
        count={{ label: "serie", shown: "10 di 27" }}
        parts={[{ key: "a", hue: "arms", size: 3, done: 0.5, now: true }]}
        note={{ hue: "arms", name: "tricipiti", left: "≈ 13 min" }}
      />,
    );
    expect(html).toContain('class="k-liveadv noted"');
    expect(html).toContain(
      '<span class="cap mu-arms"><b>tricipiti</b><span>≈ 13 min</span></span>',
    );
    expect(html).toContain('aria-label="serie 10 di 27, tricipiti, ≈ 13 min"');
    expect(html).not.toContain("<button");
  });

  it("the primary is the clock: its word what a tap does, its number the time, filled by the share", () => {
    const html = renderToStaticMarkup(
      <ClockKey label="Serie 2" clock="1:21" share={0.4} onClick={tap} />,
    );
    expect(html).toContain('class="k-btn primary k-clockkey"');
    expect(html).toContain("--share:40%");
    expect(html).toContain("<span>Serie 2</span><b>1:21</b>");
    // nothing running: the word alone, the key full
    const idle = renderToStaticMarkup(<ClockKey label="Serie 1" onClick={tap} />);
    expect(idle).toContain("--share:100%");
    expect(idle).not.toContain("<b>");
    expect(renderToStaticMarkup(<ClockKey label="x" busy onClick={tap} />)).toContain(
      "disabled",
    );
    // its colour is the state (his §20): dim while he waits, the type's while he works
    expect(
      renderToStaticMarkup(<ClockKey label="Serie 2" tone="wait" onClick={tap} />),
    ).toContain('class="k-btn primary k-clockkey wait"');
    expect(
      renderToStaticMarkup(<ClockKey label="Serie fatta" tone="work" onClick={tap} />),
    ).toContain('class="k-btn primary k-clockkey work"');
  });

  it("the foot: the lit thing's numbers as the dock's step tiles, then the keys; no band, the type's colour for the key (Q-125 (1); VIS-05: drawn small)", () => {
    const html = renderToStaticMarkup(
      <LiveFoot
        label="La serie di adesso"
        fam="train"
        stepsLabel="serie 2 di 3"
        steps={[
          {
            key: "reps",
            label: "ripetizioni",
            shown: "12",
            was: "10",
            less: { aria: "ripetizioni meno", onClick: tap },
            more: { aria: "ripetizioni più", onClick: tap },
          },
          { key: "kg", label: "carico", shown: "30 kg" },
        ]}
      >
        <ClockKey label="Serie 2" clock="1:21" onClick={tap} />
      </LiveFoot>,
    );
    expect(html).toContain('class="k-livefoot fam-train"');
    // the last time beside the number's name, only where there is one
    expect(html.match(/<i class="was">10<\/i>/g)).toHaveLength(1);
    expect(html.match(/k-docktile/g)).toHaveLength(2);
    expect(html.indexOf("k-docktile")).toBeLessThan(html.indexOf("k-clockkey"));
    expect(html).toContain('aria-label="ripetizioni meno"');
    // a number with no step either way: its keys are off
    expect(html.match(/disabled=""/g)).toHaveLength(2);
    // no numbers to change (a session over): the keys alone
    expect(
      renderToStaticMarkup(
        <LiveFoot label="x" steps={[]} stepsLabel="">
          <ClockKey label="Riprendi" onClick={tap} />
        </LiveFoot>,
      ),
    ).not.toContain("k-dockrow");
  });
});
