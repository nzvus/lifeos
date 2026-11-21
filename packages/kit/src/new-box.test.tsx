import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NewBox } from "./NewBox";

const words = { name: "Nome del cibo", close: "Chiudi", busy: "Sto creando" };

describe("NewBox (PAT-30, PAT-13: a thing made in place, its name a field with focus)", () => {
  it("is an open box in its type's colour, the name field focused, «×» and the bands under it", () => {
    const html = renderToStaticMarkup(
      <NewBox
        fam="food"
        of={{ fam: "food", kind: "ingredient" }}
        onMake={async () => null}
        onClose={() => {}}
        words={words}
      >
        <p>banda</p>
      </NewBox>,
    );
    expect(html).toContain('class="k-shape fam-food"');
    expect(html).toContain("k-box food is-open k-newbox");
    expect(html).toMatch(/<input[^>]*class="k-newname"[^>]*aria-label="Nome del cibo"/);
    expect(html).toContain('aria-label="Chiudi"');
    expect(html).toContain('<div class="k-stack g2 k-newbands"><p>banda</p></div>');
  });

  it("with no bands, no empty band", () => {
    const html = renderToStaticMarkup(
      <NewBox
        fam="food"
        of={{ fam: "food", kind: "recipe" }}
        onMake={async () => null}
        onClose={() => {}}
        words={words}
      />,
    );
    expect(html).not.toContain("k-newbands");
  });
});
