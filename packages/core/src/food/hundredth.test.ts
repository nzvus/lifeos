import Big from "big.js";
import { describe, expect, it } from "vitest";
import { seeded } from "../verbs/property";
import { hundredth } from "./hundredth";

describe("hundredth", () => {
  it("is `div(100)`, its digits, its sign and its text, on 20.000 numbers", () => {
    const r = seeded(100);
    const digits = (n: number) =>
      Array.from({ length: n }, () => String(r.int(0, 9))).join("");
    const some = [
      "0",
      "-0",
      "100",
      "0.01",
      "1e-19",
      "1e-18",
      "123456789012345678901e-20",
    ];
    for (let i = 0; i < 20_000; i += 1)
      some.push(
        `${r.pick(["", "-"])}${digits(r.int(1, 12))}${r.pick(["", "." + digits(r.int(1, 24))])}`,
      );
    for (const s of some) {
      const x = new Big(s);
      const was = x.toString();
      const [a, b] = [hundredth(x), x.div(100)];
      expect([a.s, a.e, a.c, a.toString()], s).toEqual([b.s, b.e, b.c, b.toString()]);
      expect(x.toString(), "the number given is not changed").toBe(was);
    }
  });
});
