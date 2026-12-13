import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Go, goTarget, useGo } from "./go";

const plain = {
  button: 0,
  defaultPrevented: false,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
};
const day = {
  target: "",
  download: false,
  origin: "https://app.test",
  pathname: "/oggi/2026-12-12",
  search: "",
  hash: "",
};

describe("Go: a move between days by the app's script (PAT-54, DT-62; change send-changed task 6)", () => {
  it("a plain tap on a day of the strip is the app's move to that day", () => {
    expect(goTarget(plain, day, "https://app.test")).toBe("/oggi/2026-12-12");
    expect(
      goTarget(plain, { ...day, search: "?a=1", hash: "#x" }, "https://app.test"),
    ).toBe("/oggi/2026-12-12?a=1#x");
  });
  it("a new tab, a target, a download, another site or a handled click stay the browser's", () => {
    const o = "https://app.test";
    expect(goTarget({ ...plain, ctrlKey: true }, day, o)).toBeNull();
    expect(goTarget({ ...plain, metaKey: true }, day, o)).toBeNull();
    expect(goTarget({ ...plain, shiftKey: true }, day, o)).toBeNull();
    expect(goTarget({ ...plain, button: 1 }, day, o)).toBeNull();
    expect(goTarget({ ...plain, defaultPrevented: true }, day, o)).toBeNull();
    expect(goTarget(plain, { ...day, target: "_blank" }, o)).toBeNull();
    expect(goTarget(plain, { ...day, download: true }, o)).toBeNull();
    expect(goTarget(plain, { ...day, origin: "https://other.test" }, o)).toBeNull();
    expect(goTarget(plain, null, o)).toBeNull();
  });
  it("the app's move when given, else a page load", () => {
    const seen: string[] = [];
    const app = (to: string) => void seen.push(to);
    let got: ((to: string) => void) | null = null;
    function Probe() {
      got = useGo();
      return null;
    }
    renderToStaticMarkup(
      <Go to={app}>
        <Probe />
      </Go>,
    );
    expect(got).toBe(app);
    renderToStaticMarkup(<Probe />);
    expect(got).not.toBe(app);
  });
});
