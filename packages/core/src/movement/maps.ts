/**
 * core/movement/maps.ts — a percorso's map: only a Google Maps link, as «Condividi» gives it. Asked
 * by every door that stores one, since its box draws it as a link. Pure.
 */
const MAPS =
  /^https:\/\/(www\.)?(google\.(com|[a-z]{2}|com?\.[a-z]{2})\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)([/?#@]|$)/;

export const isMapsUrl = (url: string): boolean => MAPS.test(url.trim());
