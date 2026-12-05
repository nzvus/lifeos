// PAT-15, VIS-60: a previsto's key is a ring on its rail (server markup).
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Box } from "./Box";

describe("Box: a previsto's key on its rail (PAT-15, VIS-60; his 5 Dec)", () => {
  const entry = { fam: "habit", title: "Creatina", time: "08:57", planned: true };
  it("a ring beside the hour's button, its mark a tick or a play; no keys row", () => {
    const tick = renderToStaticMarkup(
      <Box
        entry={entry}
        railKey={{ mark: "tick", label: "segna fatto", onClick() {} }}
      />,
    );
    expect(tick).toContain('class="k-railkey tick"');
    expect(tick).toContain('aria-label="Creatina: segna fatto"');
    expect(tick).toContain('class="k-rail"');
    expect(tick).not.toContain("k-acts");
    const play = renderToStaticMarkup(
      <Box entry={entry} railKey={{ mark: "play", label: "inizia", onClick() {} }} />,
    );
    expect(play).toContain('class="k-railkey play"');
  });
  it("no rail, no key; no key given, the rail alone", () => {
    const key = { mark: "tick" as const, label: "segna fatto", onClick() {} };
    expect(
      renderToStaticMarkup(<Box entry={entry} rail={false} railKey={key} />),
    ).not.toContain("k-railkey");
    expect(renderToStaticMarkup(<Box entry={entry} />)).not.toContain("k-railkey");
  });
  it("its open band has no second tick (Q-404 (a)); a fatto's band keeps its own", () => {
    const band = { label: "Colazione", done: false, tick: "Fatto" };
    const open = (b: typeof band & { onTick?: () => void }) =>
      renderToStaticMarkup(<Box entry={entry} expanded onToggle={() => {}} band={b} />);
    expect(open(band)).toContain("k-moment");
    expect(open(band)).not.toContain("k-tick");
    expect(open({ ...band, done: true, onTick() {} })).toContain("k-mtile k-tick on");
  });
  it("a key that waits stays in its row, not tappable (Q-403 (a))", () => {
    const html = renderToStaticMarkup(
      <Box
        entry={{ fam: "drink", title: "Acqua" }}
        acts={[
          { label: "+250", onClick() {}, disabled: true },
          { label: "+500", onClick() {}, disabled: true },
        ]}
      />,
    );
    expect(html.match(/disabled=""/g)).toHaveLength(2);
    expect(html).toContain("+250");
  });
});
