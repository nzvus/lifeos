import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Go } from "./go";
import { useSideMove } from "./Swipe";

type Move = ReturnType<typeof useSideMove>;

/** A strip's handlers with a finger through these points; where it went. */
function slide(points: readonly [number, number][], lift = true) {
  let move!: Move;
  const went: string[] = [];
  function Strip() {
    move = useSideMove("/before", "/after");
    return null;
  }
  renderToStaticMarkup(
    <Go to={(to: string) => void went.push(to)}>
      <Strip />
    </Go>,
  );
  const at = ([clientX, clientY]: readonly [number, number]) => ({ clientX, clientY });
  move.onPointerDown(at(points[0]!));
  for (const p of points.slice(1)) move.onPointerMove(at(p));
  if (lift) move.onPointerUp(at(points.at(-1)!));
  else {
    move.onPointerCancel();
    move.onPointerUp(at(points.at(-1)!));
  }
  return went;
}

describe("the strips of the week and of a period (W-258; fleet's gestures, G14, G15, G17)", () => {
  it("50 to the side is nothing, 90 turns it, each side its own way", () => {
    expect(
      slide([
        [200, 50],
        [150, 50],
      ]),
    ).toEqual([]);
    expect(
      slide([
        [200, 50],
        [110, 52],
      ]),
    ).toEqual(["/after"]);
    expect(
      slide([
        [100, 50],
        [190, 52],
      ]),
    ).toEqual(["/before"]);
  });
  it("a finger that starts by scrolling never turns it, however far it drifts", () => {
    expect(
      slide([
        [200, 50],
        [202, 80],
        [100, 85],
      ]),
    ).toEqual([]);
    expect(
      slide([
        [200, 50],
        [100, 200],
      ]),
    ).toEqual([]);
  });
  it("a slide the browser took for a scroll is forgotten", () => {
    expect(
      slide(
        [
          [200, 50],
          [100, 50],
        ],
        false,
      ),
    ).toEqual([]);
  });
});
