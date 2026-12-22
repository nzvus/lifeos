/**
 * The fitness rules of PAT-90 (change 2026-11-06-guards): each shape that has a kit piece
 * fails a PR when it is hand-made again in a screen, and no screen compares a type key
 * (MOD-02). Files that broke a rule on 6 Nov are counted in `lint-baseline.json` (ESLint bulk
 * suppressions): a listed file may not grow its count, and a fixed one leaves the list.
 *
 * The user, 6 Nov: «come ci assicuriamo che ricostruendo… non abbiamo di nuovo lo stesso
 * problema?» (PROD-38).
 */
import { readFileSync } from "node:fs";

const TYPE_KEYS = (() => {
  const keys = JSON.parse(
    readFileSync(new URL("./type-keys.json", import.meta.url), "utf8"),
  );
  return new Set([...keys.voce, ...keys.catalog]);
})();

/** A rule that reports every node a selector finds, with one message. */
const banned = (selector, message) => ({
  meta: { type: "problem", schema: [], messages: { banned: message } },
  create: (context) => ({
    [selector]: (node) => context.report({ node, messageId: "banned" }),
  }),
});

const jsxName = (node) => (node.name?.type === "JSXIdentifier" ? node.name.name : null);
const attr = (node, name) =>
  node.attributes.find((a) => a.type === "JSXAttribute" && a.name?.name === name);
const stringOf = (value) => {
  if (!value) return null;
  if (value.type === "Literal") return String(value.value);
  if (value.type === "JSXExpressionContainer") {
    const e = value.expression;
    if (e.type === "Literal") return String(e.value);
    if (e.type === "TemplateLiteral")
      return e.quasis.map((q) => q.value.cooked).join(" ");
  }
  return null;
};

/** `kind`, `x.kind`, `x.catalog`, `x.key`, `x.type`: a place a type key is read from. */
const KEY_NAMES = new Set(["kind", "kindKey", "catalog", "key", "type"]);
const isKeyRead = (n) =>
  (n.type === "Identifier" && KEY_NAMES.has(n.name)) ||
  (n.type === "MemberExpression" && !n.computed && KEY_NAMES.has(n.property.name)) ||
  (n.type === "ChainExpression" && isKeyRead(n.expression));
const isTypeKey = (n) => n.type === "Literal" && TYPE_KEYS.has(n.value);

const rules = {
  "no-search-input": {
    meta: {
      type: "problem",
      schema: [],
      messages: { banned: "A search field is `Find` from the kit (PAT-41)." },
    },
    create: (context) => ({
      JSXOpeningElement(node) {
        if (jsxName(node) === "input" && stringOf(attr(node, "type")?.value) === "search")
          context.report({ node, messageId: "banned" });
      },
    }),
  },
  "no-raw-form": banned(
    "JSXOpeningElement[name.name='form']",
    "A form is `ObjectForm` or `Composer` from the kit (PAT-61, PAT-62).",
  ),
  "no-window-confirm": banned(
    "CallExpression[callee.object.name='window'][callee.property.name='confirm'], CallExpression[callee.name='confirm']",
    "Confirm with the kit's `Confirm` sheet, only what cannot be undone (PAT-73).",
  ),
  "no-hand-toast": {
    meta: {
      type: "problem",
      schema: [],
      messages: { banned: "A toast is the kit's `Toast` (PAT-21, PAT-74)." },
    },
    create: (context) => ({
      JSXOpeningElement(node) {
        const cls = stringOf(attr(node, "className")?.value);
        if (cls && /\bk-toast(bar)?\b/.test(cls))
          context.report({ node, messageId: "banned" });
      },
    }),
  },
  "no-page-load": banned(
    [
      "AssignmentExpression[left.property.name='href'][left.object.name='location']",
      "AssignmentExpression[left.property.name='href'][left.object.property.name='location']",
      "AssignmentExpression[left.object.name='window'][left.property.name='location']",
      "CallExpression[callee.property.name=/^(assign|replace|reload)$/][callee.object.name='location']",
      "CallExpression[callee.property.name=/^(assign|replace|reload)$/][callee.object.property.name='location']",
    ].join(", "),
    "A page load sends the page and every held list again: move with the kit's `useGo` (DT-62).",
  ),
  "no-svg": banned(
    "JSXOpeningElement[name.name='svg']",
    "No SVG in a screen: a trend is the kit's `Chart` (PAT-53), an icon is `Glyph`.",
  ),
  "no-inline-style": banned(
    "JSXAttribute[name.name='style']",
    "No inline style: spacing, sizes and colours come from tokens (PAT-80).",
  ),
  "no-type-key-compare": {
    meta: {
      type: "problem",
      schema: [],
      messages: {
        banned:
          "Compared with the type key «{{key}}»: read it from the registry (MOD-02), or move the code into its specialisation folder (model.md §8).",
      },
    },
    create: (context) => ({
      BinaryExpression(node) {
        if (!["===", "!==", "==", "!="].includes(node.operator)) return;
        const [read, lit] = isTypeKey(node.right)
          ? [node.left, node.right]
          : [node.right, node.left];
        if (isTypeKey(lit) && isKeyRead(read))
          context.report({ node, messageId: "banned", data: { key: lit.value } });
      },
      SwitchCase(node) {
        if (node.test && isTypeKey(node.test) && isKeyRead(node.parent.discriminant))
          context.report({ node, messageId: "banned", data: { key: node.test.value } });
      },
    }),
  },
};

/** The names an object literal gives its properties. */
const keysOf = (node) =>
  new Set(node.properties.flatMap((p) => (p.key ? [p.key.name ?? p.key.value] : [])));
/** An object a function answers: its arrow's body or a `return`, under any `as`. */
const isBuilt = (node) => {
  let n = node;
  while (n.parent.type.startsWith("TS")) n = n.parent;
  return (
    n.parent.type === "ReturnStatement" ||
    (n.parent.type === "ArrowFunctionExpression" && n.parent.body === n)
  );
};
/** What tells a hand-made entry, line and day (`DayItem`, `DayLine`, `Day`) from their likes. */
const FAKE_DAY = [
  ["kind", "status", "lines"],
  ["itemId", "productId", "quantity", "values"],
  ["clock", "timed", "untimed"],
];

/** The tests' own rules (W-225): what the tests share has one home. */
const testRules = {
  "no-own-fake-day": {
    meta: {
      type: "problem",
      schema: [],
      messages: {
        banned:
          "A made-up entry, line or day is `item`, `line`, `day` from core/day/test-day.ts, with `over` for what differs (W-225).",
      },
    },
    create: (context) => ({
      ObjectExpression(node) {
        const keys = keysOf(node);
        // a row with `parentId` is what core/read answers, not an entry of a day
        if (keys.has("parentId") || !isBuilt(node)) return;
        if (FAKE_DAY.some((shape) => shape.every((k) => keys.has(k))))
          context.report({ node, messageId: "banned" });
      },
    }),
  },
  "no-own-undo-loop": banned(
    ":matches(ForStatement, ForOfStatement, WhileStatement):has(CallExpression[callee.name='run']):has(CallExpression[callee.name='revert'])",
    "A verb run and undone many times, the tables as before, is `undoLoop` from core/verbs/property.ts (W-225).",
  ),
  "no-test-helper-in-app": banned(
    "ImportDeclaration[source.value=/(^|\\u002F)(test-[a-z]+|property)$/]",
    "`test-*.ts` and `verbs/property.ts` are for the tests only: they never enter the app (W-225).",
  ),
};

export const fitness = {
  meta: { name: "lifeos-fitness" },
  rules: { ...rules, ...testRules },
};

/** Every rule as an error, for the files of screens (app/, features/). */
export const SCREEN_RULES = Object.fromEntries(
  Object.keys(rules).map((r) => [`lifeos/${r}`, "error"]),
);
