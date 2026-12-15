import { describe, it, expect } from "vitest";
import { dayIndex, dayName } from "./weekdays";

describe("availability day numbering (0–6, Sunday first)", () => {
  it("maps day names to the stored numbers", () => {
    expect(dayIndex("Sunday")).toBe(0);
    expect(dayIndex("monday")).toBe(1);
    expect(dayIndex("Saturday")).toBe(6);
  });
  it("maps stored numbers back to day names", () => {
    expect(dayName(0)).toBe("Sunday");
    expect(dayName(3)).toBe("Wednesday");
    expect(dayName(new Date("2026-12-15T12:00:00").getDay())).toBe("Tuesday");
  });
});
