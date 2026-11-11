import { describe, expect, it } from "vitest";
import { shuffle } from "./shuffle";

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x1_0000_0000;
  };
}

describe("shuffle", () => {
  it("keeps the source intact and reproduces an order from a fixed seed", () => {
    const source = ["你", "好", "我", "他"];
    expect(shuffle(source, seeded(42))).toEqual(shuffle(source, seeded(42)));
    expect(source).toEqual(["你", "好", "我", "他"]);
  });
});
