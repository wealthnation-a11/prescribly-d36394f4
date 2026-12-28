import { describe, it, expect } from "vitest";
import { appointmentDateTime, normalizeAppointment } from "./appointments";

describe("appointment date and time", () => {
  it("combines the stored date and time into one start time", () => {
    expect(appointmentDateTime({ scheduled_date: "2026-12-20", scheduled_time: "14:30" })).toBe("2026-12-20T14:30:00");
  });
  it("carries the fee and reason onto the doctor's view", () => {
    const a = normalizeAppointment({ scheduled_date: "2026-12-20", scheduled_time: "09:00", payment_amount: 3500, reason: "Fever for 3 days", notes: null });
    expect(a.duration_minutes).toBe(20);
    expect(a.consultation_fee).toBe(3500);
    expect(a.notes).toBe("Fever for 3 days");
  });
});
