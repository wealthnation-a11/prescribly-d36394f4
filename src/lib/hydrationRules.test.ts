import { describe, it, expect } from "vitest";
import { hydrationTooEarlyMessage } from "./hydrationRules";

describe("water glass can only be ticked at its scheduled time", () => {
  const due = new Date("2026-12-15T14:00:00");
  it("refuses and asks the user to wait before the scheduled time", () => {
    const msg = hydrationTooEarlyMessage(due, new Date("2026-12-15T13:30:00"));
    expect(msg).toContain("Please wait 30 min");
  });
  it("allows ticking once the scheduled time has arrived", () => {
    expect(hydrationTooEarlyMessage(due, new Date("2026-12-15T14:00:00"))).toBeNull();
    expect(hydrationTooEarlyMessage(due, new Date("2026-12-15T16:10:00"))).toBeNull();
  });
});
