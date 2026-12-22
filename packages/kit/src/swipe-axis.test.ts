import { describe, expect, it } from "vitest";
import { dragShift, lockAxis, type Drag } from "./swipe-axis";

describe("a row's swipe waits for its axis (his §241 (b): scrolling moved the tiles)", () => {
  it("is nothing while the finger has barely moved", () => {
    expect(lockAxis(6, -4)).toBeNull();
  });
  it("is a scroll when the finger goes more down than sideways", () => {
    expect(lockAxis(8, 30)).toBe("v");
    expect(lockAxis(14, -20)).toBe("v");
  });
  it("is a swipe only when sideways wins", () => {
    expect(lockAxis(-25, 6)).toBe("h");
  });
});

describe("dragShift: one move of a row's swipe", () => {
  const ev = (x: number, y: number) => {
    const captured: number[] = [];
    return {
      e: {
        clientX: x,
        clientY: y,
        pointerId: 7,
        currentTarget: {
          setPointerCapture: (id: number) => captured.push(id),
        } as unknown as Element,
      },
      captured,
    };
  };
  it("a scroll never shifts the row, and stays a scroll", () => {
    const d = { x: 100, y: 100, axis: null };
    expect(dragShift(d, ev(95, 140).e)).toBeNull();
    expect(dragShift(d, ev(40, 150).e)).toBeNull();
    expect(d.axis).toBe("v");
  });
  it("a swipe left shifts it and takes the pointer; never right", () => {
    const d = { x: 100, y: 100, axis: null };
    const m = ev(70, 104);
    expect(dragShift(d, m.e)).toBe(-30);
    expect(m.captured).toEqual([7]);
    expect(dragShift(d, ev(130, 104).e)).toBe(0);
  });
  it("the drag keeps its last shift: a lift before the page is drawn again still counts", () => {
    const d: Drag = { x: 260, y: 100, axis: null };
    for (const x of [235, 200, 165, 130]) dragShift(d, ev(x, 100).e);
    expect(d.dx).toBe(-130);
    const scroll: Drag = { x: 100, y: 100, axis: null };
    dragShift(scroll, ev(95, 140).e);
    expect(scroll.dx).toBeUndefined();
  });
  it("PAT-15: a previsto's row slides to the right too", () => {
    const d = { x: 100, y: 100, axis: null };
    expect(dragShift(d, ev(140, 104).e, true)).toBe(40);
    expect(dragShift(d, ev(60, 104).e, true)).toBe(-40);
  });
});
