import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { VariantRow } from "./VariantRow";

describe("VariantRow, a tile held (PAT-13, PAT-103; Q-463 (M1), Q-461 (A))", () => {
  it("held, a tile that can go has its bin beside its field, one frame (PAT-13, Q-463 (M1))", () => {
    const html = renderToStaticMarkup(
      <VariantRow
        items={[
          { key: "q", label: "Quaker", onRename: async () => null },
          {
            key: "e",
            label: "Esselunga",
            tint: "red",
            onRename: async () => null,
            onRemove: () => {},
            held: true,
          },
        ]}
        on="q"
        onPick={() => {}}
        words={{ row: "Marche", add: "+", name: "Nome", rename: "Nuovo nome" }}
      />,
    );
    // the name's field and the bin in the one frame, in the marca's colour; no bin at rest
    expect(html).toMatch(
      /<span class="k-held" role="group" style="--kin:red"><input class="k-kinnew k-variantname"[^>]*aria-label="Nuovo nome"[^>]*\/><button type="button" class="k-chip k-hchip k-binkey" aria-label="Elimina Esselunga"/,
    );
    expect(html.match(/k-binkey/g)).toHaveLength(1);
    expect(html).toMatch(/k-variant on k-hold"[^>]*><span class="k-kinname">Quaker/);
  });

  it("a confezione held: its grams typed in its place, its price, its bin (Q-463 (M1))", () => {
    const pack = (key: string, held: boolean) => ({
      key,
      label: key + " g",
      meta: "1,19 €",
      edit: {
        value: 1.19,
        label: "Prezzo",
        save: async () => null,
        own: { none: "— €" },
      },
      size: { value: Number(key), label: "Grammi", save: async () => null },
      onRemove: () => {},
      ...(held ? { held: true } : {}),
    });
    const html = renderToStaticMarkup(
      <VariantRow
        items={[pack("800", false), pack("1250", true)]}
        on="800"
        onPick={() => {}}
        words={{ row: "Confezioni", add: "+", name: "Grammi" }}
        kind="packs"
      />,
    );
    expect(html).toMatch(
      /<span class="k-held" role="group"><input class="k-kinnew k-variantname"[^>]*aria-label="Grammi"[^>]*value="1250"\/><button type="button" class="k-chip k-hchip k-kin k-variantprice k-editable" aria-label="Prezzo">1,19 €<\/button><button type="button" class="k-chip k-hchip k-binkey" aria-label="Elimina 1250 g"/,
    );
    // at rest its size's tile holds, and still picks
    expect(html).toMatch(/k-variant paired on k-hold" aria-pressed="true"/);
  });
});
