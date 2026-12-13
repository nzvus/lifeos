"use client";
/**
 * The Library remembers the area he last had open (W-07: with «Tutto» gone, the bar's Library
 * opens it again; `/oggi/elenco` reads this). A cookie the page writes: an area's name, nothing
 * of his, a year.
 */
import { useEffect } from "react";
import { LIBRARY_COOKIE } from "./library-cookie";

export function RememberArea({ area }: { area: string }) {
  useEffect(() => {
    document.cookie = `${LIBRARY_COOKIE}=${area}; path=/; max-age=31536000; samesite=lax`;
  }, [area]);
  return null;
}
