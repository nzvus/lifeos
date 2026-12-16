import { describe, expect, it } from "vitest";
import { MAX_WAIT_MS, parsePausa } from "./push-key";

const sub = (endpoint: string) => ({ endpoint, keys: { p256dh: "BOx", auth: "au" } });
const fcm = "https://fcm.googleapis.com/fcm/send/abc";

describe("the pausa's push request (W-132, Q-555 (a))", () => {
  it("takes a push service's subscription and a wait in range", () => {
    expect(parsePausa({ sub: sub(fcm), inMs: 90_000.4, endAt: 1 })).toEqual({
      sub: sub(fcm),
      inMs: 90_000,
      endAt: 1,
    });
    expect(
      parsePausa({
        sub: sub("https://updates.push.services.mozilla.com/x"),
        inMs: 0,
        endAt: 2,
      }),
    ).not.toBeNull();
  });
  it("posts to no other host, and never over http", () => {
    expect(
      parsePausa({
        sub: sub("https://evil.example/fcm.googleapis.com"),
        inMs: 1,
        endAt: 1,
      }),
    ).toBeNull();
    expect(
      parsePausa({
        sub: sub("https://fcm.googleapis.com.evil.example/x"),
        inMs: 1,
        endAt: 1,
      }),
    ).toBeNull();
    expect(
      parsePausa({ sub: sub("http://fcm.googleapis.com/x"), inMs: 1, endAt: 1 }),
    ).toBeNull();
    expect(parsePausa({ sub: sub("not a url"), inMs: 1, endAt: 1 })).toBeNull();
  });
  it("refuses a wait out of range or a missing part", () => {
    expect(parsePausa({ sub: sub(fcm), inMs: -1, endAt: 1 })).toBeNull();
    expect(parsePausa({ sub: sub(fcm), inMs: MAX_WAIT_MS + 1, endAt: 1 })).toBeNull();
    expect(parsePausa({ sub: sub(fcm), inMs: 1 })).toBeNull();
    expect(parsePausa({ sub: { endpoint: fcm }, inMs: 1, endAt: 1 })).toBeNull();
    expect(parsePausa(null)).toBeNull();
  });
});
