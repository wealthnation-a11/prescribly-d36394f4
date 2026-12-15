import { describe, expect, it } from "vitest";
import { createStepDetector } from "./stepDetector";

const G = 9.81;
/** Small repeatable noise so the test never flakes. */
const noise = (seed: number) => {
  let s = seed;
  return () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296 - 0.5; };
};

/** Counts steps for `seconds` of 60 readings a second. */
const count = (seconds: number, signal: (t: number) => number) => {
  const d = createStepDetector();
  let steps = 0;
  for (let i = 0; i < seconds * 60; i++) {
    const t = i / 60;
    steps += d.push(signal(t), t * 1000);
  }
  return steps;
};

describe("step detector", () => {
  it("counts walking with the phone held in the hand", () => {
    const n = noise(1);
    // 1.8 steps a second for 30 seconds = 54 steps, with a gentle in-hand bounce.
    const steps = count(30, (t) => G + 1.5 * Math.sin(2 * Math.PI * 1.8 * t) + 0.3 * n());
    expect(steps).toBeGreaterThanOrEqual(50);
    expect(steps).toBeLessThanOrEqual(56);
  });

  it("counts walking with the phone in a pocket", () => {
    const n = noise(2);
    const steps = count(30, (t) => G + 4 * Math.sin(2 * Math.PI * 1.8 * t) + 0.5 * n());
    expect(steps).toBeGreaterThanOrEqual(50);
    expect(steps).toBeLessThanOrEqual(56);
  });

  it("counts nothing while the phone lies still", () => {
    const n = noise(3);
    expect(count(30, () => G + 0.2 * n())).toBe(0);
  });

  it("does not count slowly tilting the phone", () => {
    expect(count(30, (t) => G + 0.6 * Math.sin(2 * Math.PI * 0.2 * t))).toBe(0);
  });

  it("does not count a single bump", () => {
    expect(count(10, (t) => G + (t > 3 && t < 3.15 ? 5 : 0))).toBe(0);
  });
});
