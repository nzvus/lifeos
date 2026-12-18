/**
 * A file under `/device/` that the build did not make (DT-60, change `2026-12-18-acqua-local`):
 * 404, not the signed-in page `/[area]/[type]/[id]` answering 200 HTML. The worker and the
 * engine's files sit in `public/device/`, which Next serves first; a page loaded before a deploy
 * asks for the old names, and its worker must hear «missing», not compile a page as WebAssembly.
 */
const missing = () =>
  new Response(null, {
    status: 404,
    headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" },
  });

export const GET = missing;
export const HEAD = missing;
