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
});
