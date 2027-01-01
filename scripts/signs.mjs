#!/usr/bin/env node
// What a tap says on a sign (the user, 1 Jan 2027: «una tile informativa al tocco, magari con variabili
// dinamiche»): a hatch, a dash, a fade, a notch, an icon alone is never explained by words that always
// stand there; a tap explains it in one info tile with the numbers of that place. Read from the code:
//   sign    a class of kit.css that draws a hatch, a dash, a fade or a mark, in each component that draws it
//   legend  an element that holds a mark and its word, and no more
//   key     a button or link that shows only an icon, always or in one of its states
// Each has its verdict in signs.json: «says: who makes the sentence», «does: what is seen to happen»,
// («says: who, in Card.tsx» where the tap is its caller's), «decor: why it means nothing», «silent», «owed» (a legend that must go), «not: why» (no legend after all).
// usage: node scripts/signs.mjs [--list | --json | --save] [--root <folder>]
//        no flag: the check. --save writes a lower count of silent and owed, never a higher one.
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
import { parse, relTo, resolver, walk } from "./source.mjs";

const HERE = path.resolve(import.meta.dirname, "..");
const CSS = "packages/kit/styles/kit.css";
const LEDGER = "scripts/signs.json";
const DIRS = [
  "shells/web/src",
  "packages/core/src",
  "packages/kit/src",
  "packages/app/src",
];
/** Where a mark is drawn: the kit and the screens, the gallery's samples apart. */
const DRAWN = /^(packages\/kit\/src|shells\/web\/src\/(features|app))\/.*\.tsx$/;
const SAMPLE = /\.(test|d|generated)\.|\/testing\/|\/\(gallery\)\//;

// ---- the style sheet: which classes draw a sign

/** A mark by its name, however it is drawn. */
const NAMED =
  /^(k-(?:[\w]+-)*)?(notch|tick|tickdot|flag|goal|mean|mark|spendmark|favmark|need|record|rec|was|last|now|sofar|usual|range|star|hatch|l70)$|^(band|me)$/;
/** A state of what stands around, without which the class draws nothing of the kind. */
const STATE = /^(planned|plan|none|nodata|off|k-missing|now|day|limit)$/;
const LIT = /^(dim|on|out|limit|sure|opened|lit)$/;
/** `2000`: a line that draws itself once, whole at its end. */
const DRAWS = [
  ["hatch", /repeating-linear-gradient|var\(--[\w-]*hatch/],
  ["dash", /:[^;]*\b(dashed|dotted)\b|stroke-dasharray:(?!\s*(none|0\b|2000))/],
  ["fade", /mask(-image)?:(?!\s*none)/],
];

const splitTop = (s, at) => {
  const out = [""];
  let deep = 0;
  for (const c of s) {
    if (c === "(" || c === "[") deep++;
    if (c === ")" || c === "]") deep--;
    if (!deep && at.test(c)) out.push("");
    else out[out.length - 1] += c;
  }
  return out.map((x) => x.trim()).filter(Boolean);
};
/** The end of the bracket opened at `i`. */
const closing = (s, i) => {
  for (let deep = 0; i < s.length; i++) {
    if (s[i] === "(") deep++;
    if (s[i] === ")" && !--deep) return i;
  }
  return s.length;
};
/** A selector without «:not» and «:has», each choice of «:is» its own selector. */
const plainly = (sel) => {
  const m = /:(not|has|is|where)\(/.exec(sel);
  if (!m) return [sel];
  const from = m.index + m[0].length;
  const end = closing(sel, from - 1);
  const rest = sel.slice(end + 1);
  const given = /not|has/.test(m[1]) ? ["*"] : splitTop(sel.slice(from, end), /,/);
  // `:is(…, *)` only adds weight: anything fits
  const into = given.includes("*") ? [""] : given;
  return into.flatMap((x) => plainly(sel.slice(0, m.index) + x + rest));
};
const classesIn = (s) => [...s.matchAll(/\.([a-z][\w-]*)/gi)].map((m) => m[1]);

/** Every sign of the sheet: its name as the ledger says it, its own classes and those around it. */
export function signsOf(css) {
  const out = new Map();
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/--[\w-]+:[^;{}]*;/g, "");
  for (const [, head, body] of bare.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const how = DRAWS.filter(([, re]) => re.test(body)).map(([k]) => k);
    for (const one of splitTop(head.slice(head.lastIndexOf(";") + 1), /,/).flatMap(
      plainly,
    )) {
      const parts = splitTop(one.replace(/::?[\w-]+(\([^)]*\))?/g, ""), /[\s>+~]/);
      const last = parts.findLastIndex((p) => classesIn(p).length);
      if (last < 0) continue;
      const all = classesIn(parts[last]);
      // a mark by its name is one mark, lit or dimmed
      const bare = all.filter((c) => !LIT.test(c));
      const own = how.length || !bare.length ? all : bare;
      const mark = last === parts.length - 1 && own.some((c) => NAMED.test(c));
      if (!how.length && !mark) continue;
      const around = parts.slice(0, last).flatMap(classesIn);
      const near = own.some((c) => c.startsWith("k-"))
        ? ""
        : (around.findLast((c) => c.startsWith("k-")) ?? around.at(-1) ?? "");
      const tail = parts.slice(last + 1).map((t) => " " + t.replace(/\[.*\]/, ""));
      const state = !how.length
        ? []
        : [...new Set(around.filter((c) => STATE.test(c) && !own.includes(c)))];
      const name =
        state.map((c) => "." + c + " ").join("") + "." + own.join(".") + tail.join("");
      const key = near + " " + name;
      const row = out.get(key) ?? { name, own, near, how: new Set() };
      for (const h of how.length ? how : ["mark"]) row.how.add(h);
      out.set(key, row);
    }
  }
  for (const r of out.values()) if (r.how.size > 1) r.how.delete("mark");
  return [...out.values()];
}

// ---- the code: each file's units (its top-level names), the classes and the names each holds

const isFn = (n) => n && ts.isFunctionLike(n);
const text = (n) => n.getText().replace(/\s+/g, " ");

export function read(root) {
  const rel = relTo(root);
  const files = DIRS.flatMap((d) => walk(path.join(root, d))).filter(
    (f) => /\.tsx?$/.test(f) && !/\.(test|d)\.tsx?$/.test(f),
  );
  const [web, core, kit, app] = DIRS.map((d) => path.join(root, d));
  const APP = "@lifeos/app/";
  const resolve = (from, spec) =>
    spec === "@lifeos/kit"
      ? path.join(kit, "index.ts")
      : spec.startsWith(APP)
        ? resolver(web, app)(from, spec.replace(APP, "@lifeos/core/"))
        : resolver(web, core)(from, spec);
  const mods = new Map();
  for (const f of files) {
    const m = {
      file: f,
      rel: rel(f),
      units: new Map(),
      imports: new Map(),
      out: new Map(),
      star: [],
      reads: new Set(),
    };
    mods.set(f, m);
    const sf = parse(f);
    m.text = sf.text;
    for (const s of sf.statements) {
      if (ts.isImportDeclaration(s)) {
        const to = resolve(f, s.moduleSpecifier.text);
        if (!to) continue;
        const c = s.importClause;
        if (c?.isTypeOnly) continue;
        if (c?.name) m.imports.set(c.name.text, { to, name: "default" });
        const b = c?.namedBindings;
        if (!b) m.reads.add(to);
        else if (ts.isNamespaceImport(b)) m.imports.set(b.name.text, { to, name: "*" });
        else
          for (const e of b.elements)
            if (!e.isTypeOnly)
              m.imports.set(e.name.text, { to, name: (e.propertyName ?? e.name).text });
      } else if (ts.isExportDeclaration(s)) {
        const to = s.moduleSpecifier ? resolve(f, s.moduleSpecifier.text) : f;
        if (!to) continue;
        if (!s.exportClause) m.star.push(to);
        else if (ts.isNamedExports(s.exportClause))
          for (const e of s.exportClause.elements)
            m.out.set(e.name.text, { to, name: (e.propertyName ?? e.name).text });
      } else if (ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s)) {
        const def = s.modifiers?.some((x) => x.kind === ts.SyntaxKind.DefaultKeyword);
        m.units.set(s.name?.text ?? "default", s);
        if (def) m.out.set("default", { to: f, name: s.name?.text ?? "default" });
      } else if (ts.isVariableStatement(s)) {
        for (const d of s.declarationList.declarations)
          for (const n of ts.isIdentifier(d.name)
            ? [d.name]
            : d.name.elements.map((e) => e.name).filter((x) => x && ts.isIdentifier(x)))
            m.units.set(n.text, d);
      } else if (ts.isExportAssignment(s)) m.units.set("default", s);
    }
    // a part loaded late: `import("./X")`
    const late = (n) => {
      if (
        ts.isCallExpression(n) &&
        n.expression.kind === ts.SyntaxKind.ImportKeyword &&
        ts.isStringLiteral(n.arguments[0])
      ) {
        const to = resolve(f, n.arguments[0].text);
        if (to) m.reads.add(to);
      }
      ts.forEachChild(n, late);
    };
    if (/\bimport\(/.test(sf.text)) late(sf);
  }
  /** The file and the unit a name stands for, through any index. */
  const origin = (to, name, seen = new Set()) => {
    const m = mods.get(to);
    if (!m || seen.has(to + name)) return null;
    seen.add(to + name);
    const e = m.out.get(name);
    if (e && !(e.to === to && e.name === name)) return origin(e.to, e.name, seen);
    if (m.units.has(name)) return { file: to, name };
    const i = m.imports.get(name);
    if (i) return origin(i.to, i.name, seen);
    for (const s of m.star) {
      const o = origin(s, name, seen);
      if (o) return o;
    }
    return null;
  };
  const tree = { root, mods, origin };
  tree.find = (m, name) =>
    m.units.has(name)
      ? { file: m.file, name }
      : m.imports.has(name)
        ? origin(m.imports.get(name).to, m.imports.get(name).name)
        : null;
  return tree;
}

/** Read for one word of it, drawn by nobody there (`front-map.mjs` says the same). */
const READ_ONLY = new Set([
  "shells/web/src/app/(app)/oggi/elenco/library-data.ts NEW_FORMS",
]);
/** The units the current pages reach, `file#name`; the pages come from inventory.mjs, its one list. */
function reached(tree, pages) {
  const seen = new Set();
  const todo = [];
  const put = (file, name) => {
    const k = file + "#" + name;
    if (seen.has(k)) return;
    seen.add(k);
    todo.push([file, name]);
  };
  const whole = (f) => {
    const m = mods.get(f);
    if (!m) return;
    for (const n of m.units.keys()) put(f, n);
    for (const n of m.out.keys()) {
      const o = tree.origin(f, n);
      if (o) put(o.file, o.name);
    }
  };
  const { mods } = tree;
  const app = path.join(tree.root, "shells/web/src/app");
  for (const f of mods.keys()) {
    if (!f.startsWith(app) || SAMPLE.test(f)) continue;
    const route =
      "/" +
      path
        .relative(app, path.dirname(f))
        .split(path.sep)
        .filter((p) => p && !/^\(.*\)$/.test(p))
        .join("/");
    const name = path.basename(f);
    if (
      name === "page.tsx"
        ? pages.includes(route)
        : /^(layout|loading|not-found|error|global-error)\.tsx$/.test(name)
    )
      whole(f);
  }
  while (todo.length) {
    const [file, name] = todo.pop();
    const m = mods.get(file);
    for (const r of m.reads) whole(r);
    const visit = (n) => {
      if (ts.isTypeNode(n)) return;
      if (
        ts.isIdentifier(n) &&
        !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)
      ) {
        if (READ_ONLY.has(m.rel + " " + n.text)) return;
        const i = m.imports.get(n.text);
        if (i?.name === "*") whole(i.to);
        else {
          const o = tree.find(m, n.text);
          if (o) put(o.file, o.name);
        }
      }
      ts.forEachChild(n, visit);
    };
    visit(m.units.get(name));
  }
  return seen;
}

const COMPARES = new Set([
  ts.SyntaxKind.EqualsEqualsEqualsToken,
  ts.SyntaxKind.ExclamationEqualsEqualsToken,
]);
/** The classes an expression may give, a name followed to what it stands for; «x*»: a half one. */
function classesOf(tree, m, unit, expr) {
  const out = new Set();
  const seen = new Set();
  const visit = (n, mod, plain = false) => {
    if (ts.isBinaryExpression(n) && COMPARES.has(n.operatorToken.kind)) return;
    if (
      ts.isStringLiteralLike(n) ||
      ts.isTemplateHead(n) ||
      ts.isTemplateMiddleOrTemplateTail(n)
    ) {
      const plus =
        ts.isBinaryExpression(n.parent) &&
        n.parent.operatorToken.kind === ts.SyntaxKind.PlusToken;
      const open =
        (plus || ts.isTemplateHead(n) || ts.isTemplateMiddle(n)) && /-$/.test(n.text);
      const ws = n.text.split(/\s+/).filter(Boolean);
      ws.forEach((w, i) => {
        out.add(w);
        if (open && i === ws.length - 1) out.add(w + "*");
      });
      return;
    }
    if (
      ts.isIdentifier(n) &&
      !(ts.isPropertyAccessExpression(n.parent) && n.parent.name === n)
    ) {
      if (plain) return;
      const own = mod === m ? localOf(unit, n.text) : null;
      const o = own ? null : tree.find(mod, n.text);
      const to = own ?? (o && mods(tree, o));
      if (to && !seen.has(to) && seen.size < 40) {
        seen.add(to);
        const then = ts.isVariableDeclaration(to) ? to.initializer : to;
        if (then && !hasJsx(then)) visit(then, o ? tree.mods.get(o.file) : mod);
      }
      // the one a list is gone through with: `["done", "plan"].map((k) => <i className={k} />)`
      const through = !to && listOf(n);
      const list =
        through && ts.isIdentifier(through) ? localOf(unit, through.text) : through;
      if (!list || seen.has(list)) return;
      seen.add(list);
      visit(list, mod, true);
      return;
    }
    if (ts.isTypeNode(n)) return;
    ts.forEachChild(n, (c) => visit(c, mod, plain));
  };
  visit(expr, m);
  return out;
}
const mods = (tree, o) => tree.mods.get(o.file).units.get(o.name);
const hasJsx = (n) =>
  ts.isJsxElement(n) ||
  ts.isJsxSelfClosingElement(n) ||
  ts.isJsxFragment(n) ||
  !!ts.forEachChild(n, hasJsx);
/** The list whose `map` names `id` as its item. */
function listOf(id) {
  for (let f = id.parent; f; f = f.parent)
    if (isFn(f) && f.parameters[0]?.name.getText() === id.text)
      return ts.isCallExpression(f.parent) &&
        ts.isPropertyAccessExpression(f.parent.expression)
        ? f.parent.expression.expression
        : null;
  return null;
}
/** A `const` or a function named inside a unit. */
function localOf(unit, name) {
  const visit = (n) =>
    (ts.isVariableDeclaration(n) || ts.isFunctionDeclaration(n)) &&
    n !== unit &&
    n.name &&
    ts.isIdentifier(n.name) &&
    n.name.text === name
      ? n
      : ts.forEachChild(n, visit);
  return visit(unit);
}

// ---- what an element shows

const attr = (el, name) =>
  el.attributes.properties.find((p) => ts.isJsxAttribute(p) && p.name.getText() === name);
const attrText = (el, name) => {
  const i = attr(el, name)?.initializer;
  return !i ? "" : ts.isStringLiteral(i) ? i.text : text(i.expression ?? i);
};
const opening = (n) => (ts.isJsxElement(n) ? n.openingElement : n);
const tagOf = (n) => opening(n).tagName.getText();
const ICON = /^(Glyph|svg)$|Icon$|Glyph$/;
const HIDDEN = /\b(k-)?(sr|sr-only|k-vh|visually-hidden)\b/;

/** The states a thing may be drawn in, each a set of: icon, mark (an empty element), word. */
function shows(tree, m, unit, n, deep = 0) {
  const one = (w) => [new Set([w])];
  const none = [new Set()];
  const go = (x) => shows(tree, m, unit, x, deep);
  const all = (xs) =>
    xs.reduce((acc, x) => {
      const s = go(x);
      return acc.flatMap((a) => s.map((b) => new Set([...a, ...b]))).slice(0, 64);
    }, none);
  if (!n) return none;
  if (ts.isJsxText(n) || ts.isStringLiteralLike(n))
    return !n.text.trim() ? none : one(/[\p{L}\d]/u.test(n.text) ? "word" : "icon");
  if (ts.isJsxExpression(n)) return n.expression ? go(n.expression) : none;
  if (
    ts.isParenthesizedExpression(n) ||
    ts.isAsExpression(n) ||
    ts.isNonNullExpression(n)
  )
    return go(n.expression);
  if (ts.isJsxFragment(n)) return all(n.children);
  if (ts.isConditionalExpression(n)) return [...go(n.whenTrue), ...go(n.whenFalse)];
  if (
    ts.isBinaryExpression(n) &&
    n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  )
    return [...none, ...go(n.right)];
  if (
    n.kind === ts.SyntaxKind.NullKeyword ||
    n.kind === ts.SyntaxKind.FalseKeyword ||
    text(n) === "undefined"
  )
    return none;
  if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
    const tag = tagOf(n);
    if (ICON.test(tag)) return one("icon");
    if (/^(input|style)$/.test(tag) || HIDDEN.test(attrText(opening(n), "className")))
      return none;
    const kids = ts.isJsxElement(n) ? n.children : [];
    if (/^[a-z]/.test(tag)) {
      const inside = all(kids);
      return inside.every((s) => !s.size) &&
        (attr(opening(n), "className") || tag === "i")
        ? one("mark")
        : inside;
    }
    // a component: what its own body shows, what it is given apart
    const o = deep < 3 ? tree.find(m, tag) : null;
    const body = o && mods(tree, o);
    const given = all(kids);
    if (!body) return one("word");
    const mod = tree.mods.get(o.file);
    const drawn = returnsOf(body).flatMap((r) => shows(tree, mod, body, r, deep + 1));
    const iconAlone = drawn.length && drawn.every((s) => !s.has("word"));
    return iconAlone ? (given.some((s) => s.size) ? given : drawn) : one("word");
  }
  if (ts.isIdentifier(n)) {
    const own = localOf(unit, n.text);
    const init = own && ts.isVariableDeclaration(own) ? own.initializer : null;
    if (init && hasJsx(init) && !isFn(init) && !ts.isCallExpression(init))
      return go(init);
  }
  return one("word");
}
/** What a component returns. */
function returnsOf(fn) {
  let f = ts.isVariableDeclaration(fn) ? fn.initializer : fn;
  while (f && ts.isCallExpression(f)) f = f.arguments[0];
  if (!isFn(f) || !f.body) return [];
  if (!ts.isBlock(f.body)) return [f.body];
  const out = [];
  const visit = (n) => {
    if (isFn(n)) return;
    if (ts.isReturnStatement(n) && n.expression) out.push(n.expression);
    ts.forEachChild(n, visit);
  };
  visit(f.body);
  return out;
}

// ---- the three sets

const PRESSED = /^(button|a|summary|label|Link|Key)$/;
const lineOf = (n) =>
  n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line + 1;

/** A mark and its word, and nothing else: the shape of a legend's entry; or a word written on a
 *  mark (`marks`: the classes that draw one). */
function namesMark(tree, m, unit, n, marks) {
  const kids = n.children.filter((c) => !ts.isJsxText(c) || c.text.trim());
  const drawn = (k) => {
    const s = shows(tree, m, unit, k);
    return (
      s.some((x) => x.has("mark") && !x.has("word")) || /^\{marks?[[.]/.test(text(k))
    );
  };
  const word = (k) => {
    if (ts.isJsxText(k)) return true;
    if (ts.isJsxExpression(k)) {
      const e = k.expression;
      // `{word && <span>{word}</span>}`
      if (e && ts.isBinaryExpression(e)) return word(e.right);
      return !!e && /^[\w.!]+(\[\w+\])?!?$/.test(text(e));
    }
    return (
      ts.isJsxElement(k) &&
      /^(span|small)$/.test(tagOf(k)) &&
      k.children.length === 1 &&
      word(k.children[0])
    );
  };
  if (kids.length === 1)
    return (
      marks.has(/^"?([\w-]+)/.exec(attrText(n.openingElement, "className"))?.[1]) &&
      word(kids[0])
    );
  const at = kids.findIndex((k) => !drawn(k));
  return at > 0 && at === kids.length - 1 && word(kids[at]);
}

export function scan(tree, pages) {
  const now = reached(tree, pages);
  const rows = [];
  const put = (m, unit, set, kind, name, line) => {
    const id0 = `${m ? m.rel + "#" + unit : CSS + "#nobody"}/${name}`;
    const one = set === "sign" && rows.find((r) => r.id === id0);
    if (one) {
      const hows = new Set([...one.kind.split("+"), ...kind.split("+")]);
      if (hows.size > 1) hows.delete("mark");
      return void (one.kind = [...hows].join("+"));
    }
    let id = id0;
    for (let i = 2; rows.some((r) => r.id === id); i++) id = id0 + "~" + i;
    rows.push({
      id,
      set,
      kind,
      line,
      file: m?.file ?? null,
      old: !!m && !now.has(m.file + "#" + unit),
    });
  };
  const signs = signsOf(fs.readFileSync(path.join(tree.root, CSS), "utf8"));
  const marks = new Set(signs.flatMap((s) => s.own.filter((c) => !/^(k-.*|.)$/.test(c))));
  const holds = [];
  for (const m of tree.mods.values()) {
    if (!DRAWN.test(m.rel) || SAMPLE.test(m.rel)) continue;
    for (const [name, unit] of m.units) {
      const classes = new Map();
      const legends = new Set();
      const parts = new Set();
      const visit = (n, near) => {
        if (
          ts.isJsxAttribute(n) &&
          /^(className|cls|look)$/.test(n.name.getText()) &&
          n.initializer
        ) {
          for (const c of classesOf(
            tree,
            m,
            unit,
            n.initializer.expression ?? n.initializer,
          ))
            if (!classes.has(c)) classes.set(c, lineOf(n));
        }
        if (
          ts.isCallExpression(n) &&
          ts.isIdentifier(n.expression) &&
          m.units.has(n.expression.text)
        )
          parts.add(m.file + "#" + n.expression.text);
        if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n)) {
          const el = opening(n);
          const part = /^[A-Z]/.test(tagOf(n)) && tree.find(m, tagOf(n));
          if (part) parts.add(part.file + "#" + part.name);
          const cls = attrText(el, "className");
          const own = /k-[\w-]+/.exec(cls)?.[0];
          // a legend by its own name, or by its shape
          const named = /(^|[\s"])(lg|[a-z]+lb|[\w-]*-legend)\b/.exec(cls)?.[2];
          const shaped = ts.isJsxElement(n) && namesMark(tree, m, unit, n, marks);
          const legend =
            named ?? (shaped && (own ?? /^"?([a-z][\w-]*)/.exec(cls)?.[1] ?? near));
          if (legend && !legends.has(legend)) {
            legends.add(legend);
            put(m, name, "legend", "words", "legend ." + legend, lineOf(n));
          }
          near = own ?? near;
          // a label is a key only when it opens the phone's own file picker
          const pick = tagOf(n) !== "label" || /type="file"/.test(n.getText());
          if ((PRESSED.test(tagOf(n)) && pick) || attrText(el, "role") === "button") {
            const kids = ts.isJsxElement(n) ? n.children : [];
            const frag = kids
              .map((k) => shows(tree, m, unit, k))
              .reduce(
                (a, s) =>
                  a.flatMap((x) => s.map((y) => new Set([...x, ...y]))).slice(0, 64),
                [new Set()],
              );
            if (frag.some((s) => s.has("icon") && !s.has("word"))) {
              const said =
                attrText(el, "aria-label") ||
                attrText(el, "label") ||
                attrText(el, "title") ||
                attrText(el, "href") ||
                attrText(el, "onClick") ||
                tagOf(n);
              const sometimes = frag.some((s) => s.has("word"));
              put(
                m,
                name,
                "key",
                sometimes ? "icon, at times" : "icon",
                said.slice(0, 70),
                lineOf(n),
              );
            }
          }
        }
        ts.forEachChild(n, (c) => visit(c, near));
      };
      visit(unit, null);
      if (classes.size) holds.push({ m, name, classes, parts });
    }
  }
  const inFile = new Map();
  for (const h of holds)
    inFile.set(h.m, new Set([...(inFile.get(h.m) ?? []), ...h.classes.keys()]));
  const gives = (set, c) =>
    set.has(c) ||
    [...set.keys()].some((x) => x.endsWith("-*") && c.startsWith(x.slice(0, -1)));
  // a class that only means something in a frame is drawn by who draws the frame, or by a part of it
  const byId = new Map(holds.map((h) => [h.m.file + "#" + h.name, h]));
  const under = (g) => {
    const all = new Set();
    const go = (h) =>
      h?.parts.forEach((p) => !all.has(p) && all.add(p) && go(byId.get(p)));
    go(g);
    return all;
  };
  for (const s of signs) {
    const { near } = s;
    const main = s.own.find((c) => c.startsWith("k-")) ?? s.own[0];
    const said = (h, c) => gives(inFile.get(h.m), c) || h.m.text.includes(`"${c}"`);
    const fits = [
      (h) => s.own.every((c) => gives(h.classes, c)),
      (h) => gives(h.classes, main) && s.own.every((c) => said(h, c)),
      (h) => main === "k-" + h.name.toLowerCase(),
      // the word is handed on: `one("t", 1, "plan")`, a table's `["rain"]`
      (h) => h.classes.has(near) && s.own.every((c) => h.m.text.includes(`"${c}"`)),
      // its state comes as a prop: who draws the frame and the bare class
      (h) => gives(h.classes, main) && h.classes.has(near),
    ];
    const framed = near ? holds.filter((h) => gives(h.classes, near)) : [];
    const inside = framed.flatMap((g) =>
      [...(g.under ??= under(g))].map((p) => byId.get(p)).filter(Boolean),
    );
    const files = new Set(framed.map((g) => g.m));
    const pools = near
      ? [[...framed, ...inside].filter((h) => files.has(h.m)), inside]
      : [holds];
    const who = new Set(
      fits.flatMap((fit) => pools.map((p) => p.filter(fit))).find((x) => x.length),
    );
    for (const h of who)
      put(h.m, h.name, "sign", [...s.how].join("+"), s.name, h.classes.get(main) ?? 0);
    // a rule no component draws still asks for its verdict: dead, or drawn by a name made up at run time
    if (!who.size) put(null, null, "sign", [...s.how].join("+"), s.name, 0);
  }
  return rows;
}

// ---- the ledger and the check

/** The files a file reaches by import, itself first; a kit name through the index, to its own file. */
function reaches(tree, file) {
  const seen = new Set([file]);
  for (const f of seen) {
    const m = tree.mods.get(f);
    if (!m) continue;
    for (const r of m.reads) seen.add(r);
    for (const r of m.star) seen.add(r);
    for (const { to, name } of [...m.imports.values(), ...m.out.values()])
      seen.add(tree.origin(to, name)?.file ?? to);
  }
  return seen;
}

const WORDS_OF = /^(says|does|decor|not): (.+)$/;
const counts = (v) => /^(silent|owed)\b/.test(v);

/** What is wrong: the code's rows against the ledger's verdicts. */
export function faults(tree, rows, ledger) {
  const out = [];
  const said = ledger.rows;
  const here = new Map(rows.map((r) => [r.id, r]));
  for (const r of rows)
    if (!(r.id in said))
      out.push(
        r.set === "legend"
          ? `${r.id}: a new legend (line ${r.line}): no words that always stand there, a tap says it in one info tile`
          : `${r.id}: a new ${r.set} (${r.kind}, line ${r.line}) with no verdict: what does a tap on it say?`,
      );
  for (const [id, v] of Object.entries(said)) {
    const r = here.get(id);
    if (!r) {
      out.push(`${id}: gone from the code: take its row out (--save does)`);
      continue;
    }
    const m = WORDS_OF.exec(v);
    if (!m && !/^(silent|owed)(: .+)?$/.test(v))
      out.push(
        `${id}: «${v}» is no verdict (says: · does: · decor: · silent · owed · not:)`,
      );
    else if (r.set === "legend" && !/^(owed|not)\b/.test(v))
      out.push(
        `${id}: a legend is «owed» till it goes, or «not: why» when it names no mark`,
      );
    else if (r.set !== "legend" && /^(owed|not)\b/.test(v))
      out.push(`${id}: «${v}» is a legend's verdict, this is a ${r.set}`);
    else if (m?.[1] === "says") {
      const name = /^[\w$]+/.exec(m[2])?.[0];
      const holds = [...tree.mods.values()].filter((x) => name && x.units.has(name));
      // «says: eatenSaid, in DayCard.tsx»: the tap is its caller's, which reaches the drawing too
      const by = /, in ([\w./-]+\.tsx)$/.exec(m[2])?.[1];
      const from = by
        ? [...tree.mods.values()].find((x) => x.rel.endsWith("/" + by))?.file
        : r.file;
      const reach = from ? reaches(tree, from) : new Set();
      if (!holds.length)
        out.push(`${id}: says «${name}», and nothing in the code has that name`);
      else if (by && !reach.has(r.file))
        out.push(`${id}: says «${name}» in ${by}, which does not draw it`);
      else if (!holds.some((x) => reach.has(x.file)))
        out.push(
          `${id}: says «${name}», and its file does not reach ${holds.map((x) => x.rel).join(", ")}`,
        );
      else if (holds.every((x) => x.rel.endsWith("/sign-says.ts")) && !/Said$/.test(name))
        out.push(
          `${id}: «${name}» of sign-says.ts makes no sentence: a maker's name ends in «Said»`,
        );
    }
  }
  const n = Object.values(said).filter(counts).length;
  if (n > ledger.most)
    out.push(`${n} silent or owed, ${ledger.most} allowed: the number only goes down`);
  if (owed(said) > (ledger.owed ?? Infinity))
    out.push(`${owed(said)} legends, ${ledger.owed} allowed: a legend only goes`);
  return out;
}

/** The current pages, from inventory.mjs: one list. */
export const currentPages = () =>
  [
    .../const CURRENT = \[([\s\S]*?)\n\];/
      .exec(fs.readFileSync(path.join(HERE, "scripts/inventory.mjs"), "utf8"))[1]
      .matchAll(/"([^"]+)"/g),
  ].map((m) => m[1]);

function list(rows, said) {
  const NAMES = { sign: "signs", legend: "legend rows", key: "icon-only keys" };
  const of = (xs, re) => xs.filter((r) => re.test(said[r.id] ?? "silent")).length;
  for (const [set, name] of Object.entries(NAMES)) {
    const all = rows.filter((r) => r.set === set);
    const line = (what, xs) => {
      const asked = xs.length - of(xs, /^(decor|not)\b/);
      const mute = of(xs, /^(silent|owed)\b/);
      return `${what} ${mute} of ${asked} silent (says ${of(xs, /^says/)}, does ${of(xs, /^does/)}; ${xs.length - asked} more mean nothing)`;
    };
    console.log(
      `\n${name}: ${line(
        "current pages",
        all.filter((r) => !r.old),
      )} · ${line("all", all)}`,
    );
    for (const r of all.filter((x) => counts(said[x.id] ?? "silent")))
      console.log(
        `  ${r.old ? "old  " : ""}${r.id}:${r.line}  ${r.kind}  ${said[r.id] ?? "NO VERDICT"}`,
      );
  }
}

const owed = (rows) => Object.values(rows).filter((v) => /^owed/.test(v)).length;

function main(args) {
  const at = args.indexOf("--root");
  const root = at < 0 ? HERE : path.resolve(args[at + 1]);
  const file = path.join(root, LEDGER);
  const ledger = JSON.parse(fs.readFileSync(file, "utf8"));
  const tree = read(root);
  const rows = scan(tree, currentPages());
  if (args.includes("--json"))
    return void console.log(JSON.stringify(rows.map(({ file: _, ...r }) => r)));
  if (args.includes("--list")) return list(rows, ledger.rows);
  if (args.includes("--save")) {
    const here = new Set(rows.map((r) => r.id));
    const kept = Object.entries(ledger.rows).filter(([id]) => here.has(id));
    const n = kept.filter(([, v]) => counts(v)).length;
    if (n > ledger.most) {
      console.error(
        `signs: ${n} silent or owed, ${ledger.most} allowed: not saved, the number only goes down`,
      );
      process.exit(1);
    }
    ledger.rows = Object.fromEntries(kept.sort(([a], [b]) => (a < b ? -1 : 1)));
    ledger.most = n;
    if ("owed" in ledger) ledger.owed = Math.min(ledger.owed, owed(ledger.rows));
    fs.writeFileSync(file, JSON.stringify(ledger, null, 2) + "\n");
  }
  const bad = faults(tree, rows, ledger);
  if (bad.length) {
    console.error(
      `signs: ${bad.length} to answer (a tap explains a sign, no legend does; verdicts in ${LEDGER})`,
    );
    for (const b of bad) console.error("  " + b);
    process.exit(1);
  }
  console.log(
    `signs: ${rows.length} signs, legends and icon keys, each with its verdict; ${ledger.most} still silent or owed`,
  );
}

if (process.argv[1] === import.meta.filename) main(process.argv.slice(2));
