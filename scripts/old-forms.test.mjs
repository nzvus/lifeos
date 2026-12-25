// No current page opens an old form (W-42): the repo as it stands, and the check seen to fail.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { ALLOWED, FORMS, judge, oldForms, PAGES } from "./old-forms.mjs";

const ROOT = path.resolve(import.meta.dirname, "..");

describe("old-forms.mjs on the app (W-42, PAT-60, PAT-100)", () => {
  it("no current page opens an old form but the allowed ones", () => {
    const { found, files } = oldForms(ROOT);
    // the Library's list and the day's are reached: an import not followed would pass as clean
    for (const f of ["features/library/Library.tsx", "features/day/DayView.tsx"])
      expect([...files]).toContain("shells/web/src/" + f);
    expect(judge(found)).toEqual([]);
  });
  it("every file it names is there, every allowance has its reason", () => {
    for (const f of [...PAGES, ...FORMS, ...Object.keys(ALLOWED)])
      expect(fs.existsSync(path.join(ROOT, f)), f).toBe(true);
    for (const why of Object.values(ALLOWED).flatMap((x) => Object.values(x)))
      expect(why.length).toBeGreaterThan(20);
  });
});

describe("old-forms.mjs seen to fail", () => {
  const PAGE = "shells/web/src/app/page.tsx";
  const LIST = "shells/web/src/features/List.tsx";
  const FORM = "shells/web/src/features/Form.tsx";
  let root;
  const put = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), text);
  };
  const found = () => oldForms(root, { pages: [PAGE], forms: [FORM] }).found;
  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "old-forms-"));
    put(PAGE, 'import { List } from "@/features/List";\nexport default List;');
    put(FORM, 'export const Form = () => <a href="/voce/1" />;');
  });

  it.each([
    ["a link", '<a href="/corpo/esercizio/nuovo" />', "/corpo/esercizio/nuovo"],
    ["a query", 'go("/cibo/prodotto/nuovo?di=" + id)', "/cibo/prodotto/nuovo?di="],
    ["a template", "go(`/aggiungi/pasto?giorno=${day}`)", "/aggiungi/pasto?giorno="],
    ["a template's end", "go(`/${area}/${type}/nuovo`)", "/nuovo"],
    ["a voce", 'go("/voce/" + id)', "/voce/"],
    ["a composer", 'go("/cibo/pasto/" + id + "/componi")', "/componi"],
  ])("%s to an old form, a file away from the page", (_, code, what) => {
    put(LIST, `export const List = () => ${code};`);
    expect(found()).toEqual([{ file: LIST, what }]);
    expect(judge(found(), {})).toHaveLength(1);
    expect(judge(found(), { [LIST]: { [what]: "why" } })).toEqual([]);
  });
  it("an old form drawn, and not followed further", () => {
    put(LIST, 'import { Form } from "./Form";\nexport const List = Form;');
    expect(found()).toEqual([{ file: LIST, what: FORM }]);
  });
  it("not a comment, a type, an import's path or a word that only looks like one", () => {
    put(
      LIST,
      '// "/voce/1"\nimport type { Form } from "./Form";\nexport const List = ["/oggi", "Nuovo", "/cibo/nuovote"];',
    );
    expect(found()).toEqual([]);
  });
  it("an allowance nothing needs any more", () => {
    put(LIST, "export const List = null;");
    expect(judge(found(), { [LIST]: { "/voce/": "why" } })).toHaveLength(1);
  });
});
