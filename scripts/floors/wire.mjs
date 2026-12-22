// What travels between the measure and the app, pure (measure.test.mjs): an action's arguments as
// the browser writes them, its answer read back, the marks a page gave, medians.

/** The form's fields as a `FormData`, in order. */
export function formData(fields) {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.append(k, String(v));
  return data;
}

/**
 * A server action's request body (React's `encodeReply`): plain JSON, or a multipart body when an
 * argument is a form (its fields prefixed `_<n>_`, the argument `$K<n>`).
 */
export function actionBody(args, boundary = "----floors") {
  let n = 0;
  const parts = [];
  const list = args.map((a) => {
    if (a === undefined) return "$undefined";
    if (!(a instanceof FormData)) return a;
    n++;
    for (const [k, v] of a.entries()) parts.push([`_${n}_${k}`, v]);
    return "$K" + n.toString(16);
  });
  const root = JSON.stringify(list);
  if (!n) return { type: "text/plain;charset=UTF-8", body: root };
  const field = ([name, value]) =>
    `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`;
  return {
    type: `multipart/form-data; boundary=${boundary}`,
    body: [...parts, ["0", root]].map(field).join("") + `--${boundary}--\r\n`,
  };
}

/** A flight answer's rows by id: JSON where it is JSON, a `T` row's text whole. */
export function flightRows(buffer) {
  const rows = new Map();
  let at = 0;
  while (at < buffer.length) {
    const colon = buffer.indexOf(58, at);
    if (colon < 0) break;
    const id = buffer.toString("utf8", at, colon);
    if (buffer[colon + 1] === 84) {
      const comma = buffer.indexOf(44, colon);
      const size = parseInt(buffer.toString("utf8", colon + 2, comma), 16);
      rows.set(id, buffer.toString("utf8", comma + 1, comma + 1 + size));
      at = comma + 1 + size;
      continue;
    }
    let end = buffer.indexOf(10, colon);
    if (end < 0) end = buffer.length;
    const text = buffer.toString("utf8", colon + 1, end);
    try {
      rows.set(id, JSON.parse(text));
    } catch {
      rows.set(id, text);
    }
    at = end + 1;
  }
  return rows;
}

/** What an action answered (the row its first row's `a` names), long texts put in their place. */
export function actionResult(buffer) {
  const rows = flightRows(buffer);
  const ref = /^\$@([0-9a-f]+)$/.exec(rows.get("0")?.a ?? "")?.[1];
  if (!ref) return undefined;
  const real = (v) => {
    if (typeof v === "string") {
      const long = /^\$([0-9a-f]+)$/.exec(v)?.[1];
      if (long && rows.has(long)) return rows.get(long);
      return v === "$undefined" ? undefined : v;
    }
    if (Array.isArray(v)) return v.map(real);
    if (v && typeof v === "object")
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, real(x)]));
    return v;
  };
  return real(rows.get(ref));
}

/** The marks of the lists a page carried (ADR-0066), as the phone's `held` cookie: 16 at most. */
export const heldOf = (html) =>
  [...new Set([...html.matchAll(/\\?"m\\?":\\?"([0-9a-f]{12})\\?"/g)].map((m) => m[1]))]
    .slice(-16)
    .join(".");

/**
 * Where a page really ended: Next streams a redirect or a «not found» inside a 200 once the shell
 * has left. `to`: the address it sends to; `said`: «404» when there is no page.
 */
export function streamedEnd({ headers, body }) {
  if (headers.location) return { to: headers.location, said: "" };
  const text = body.toString("utf8");
  return {
    to: /NEXT_REDIRECT;[a-z]+;([^;"\\]+)/.exec(text)?.[1] ?? "",
    said: /NEXT_HTTP_ERROR_FALLBACK;404/.test(text) ? "404 inside the page" : "",
  };
}

/** The middle one of the numbers (of an even count, the lower of the two: a number measured). */
export const median = (xs) => [...xs].sort((a, b) => a - b)[Math.ceil(xs.length / 2) - 1];

/** What a list of statements does: how many write, and how many only open or close a transaction. */
export function split(sent) {
  const frame = sent.filter((s) => /^(begin|commit|rollback)$/i.test(s)).length;
  const write = sent.filter((s) =>
    /\b(insert into|update "|delete from)/i.test(s),
  ).length;
  return { all: sent.length, write, frame, read: sent.length - write - frame };
}

/** The page's route in the build's manifest for an address: `/corpo/elenco` → `/[area]/elenco`. */
export function routeFor(path, routes) {
  const parts = path.split("?")[0].split("/").filter(Boolean);
  const fits = (r) => {
    const want = r.split("/").filter(Boolean);
    let i = 0;
    for (const w of want) {
      if (w.startsWith("[[...")) return true;
      if (w.startsWith("[...")) return i < parts.length;
      if (i >= parts.length || !(w.startsWith("[") || w === parts[i])) return false;
      i++;
    }
    return i === parts.length;
  };
  // the most literal first, as Next: a fixed segment before a variable one, left to right
  const rank = (r) =>
    r
      .split("/")
      .filter(Boolean)
      .map((w) => (w.startsWith("[[") ? 2 : w.startsWith("[") ? 1 : 0))
      .join("");
  return routes.filter(fits).sort((a, b) => (rank(a) < rank(b) ? -1 : 1))[0];
}
