// DT-62 (change 2026-12-13-send-changed task 6d): which links are the app's move.
import { describe, expect, it } from "vitest";
import { linkMoves } from "./current";

const here = "https://app.test/cibo/elenco";

describe("a link to a current page is the app's move (DT-62, PRD-55)", () => {
  it("a day, a Library, «Come valutiamo», the gym and its start", () => {
    for (const to of [
      "/oggi",
      "/oggi/2026-12-19",
      "/oggi/elenco",
      "/corpo/elenco",
      "/cibo/elenco?vista=pasti&apri=1",
      "/oggi/andamento/come-valutiamo?modello=sleep#c-x",
      "/corpo/sessione/6c25996b-c9b6-4a07-82ed-19c1622752e4",
      "/palestra",
    ])
      expect(linkMoves(to, here), to).toBe(true);
  });
  it("a form whose save lands on a current page: the lists stay on the phone (W-250)", () => {
    for (const to of [
      "/aggiungi/spesa?giorno=2026-12-20",
      "/aggiungi/pasto",
      "/aggiungi/assunzione",
      "/voce/6c25996b-c9b6-4a07-82ed-19c1622752e4",
      "/cibo/pasto/6c25996b-c9b6-4a07-82ed-19c1622752e4",
    ])
      expect(linkMoves(to, "https://app.test/oggi"), to).toBe(true);
  });
  it("such a form on another day, from the form itself, stays a page load: its fields would stay", () => {
    const form = "https://app.test/aggiungi/spesa?giorno=2026-12-20";
    expect(linkMoves("/aggiungi/spesa?giorno=2026-12-19", form)).toBe(false);
  });
  it("an old page's, a form's or an object's link stays a page load", () => {
    for (const to of [
      "/profilo",
      "/oggi/piano",
      "/oggi/andamento",
      "/oggi/blocco/1",
      "/cibo/cibo/1",
      "/cibo/elenco/doppioni",
      "/corpo/esercizio/nuovo",
      "/cibo/pasto/nuovo",
      "/cibo/pasto/1/componi",
      "/aggiungi/assunzione/nuova",
    ])
      expect(linkMoves(to, here), to).toBe(false);
  });
  it("the page on screen itself stays the browser's: it starts over", () => {
    expect(linkMoves("/cibo/elenco", here)).toBe(false);
    expect(linkMoves("/cibo/elenco#x", here)).toBe(false);
    expect(linkMoves("/cibo/elenco?vista=pasti", here)).toBe(true);
  });
});
