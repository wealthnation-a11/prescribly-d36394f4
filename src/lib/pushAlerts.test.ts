import { describe, expect, it, vi } from "vitest";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { nextDailyOccurrence } from "./pushAlerts";

describe("daily reminder time", () => {
  const now = new Date("2026-12-15T14:00:00Z");

  it("stays today when the time is still ahead", () => {
    expect(nextDailyOccurrence(new Date("2026-12-15T20:00:00Z"), now).toISOString()).toBe("2026-12-15T20:00:00.000Z");
  });

  it("moves to tomorrow when today's time has passed", () => {
    expect(nextDailyOccurrence(new Date("2026-12-15T08:00:00Z"), now).toISOString()).toBe("2026-12-16T08:00:00.000Z");
  });

  it("catches up a reminder left several days behind", () => {
    expect(nextDailyOccurrence(new Date("2026-12-10T08:00:00Z"), now).toISOString()).toBe("2026-12-16T08:00:00.000Z");
  });
});
