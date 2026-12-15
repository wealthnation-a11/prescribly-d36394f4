import { describe, expect, it } from "vitest";
import { latestEncounter } from "./doctorEncounters";

describe("prescription encounter selection", () => {
  it("links a newer appointment rather than an older consultation", () => {
    expect(latestEncounter({ last_seen: "2026-12-01T10:00:00", last_session_id: "old-session", last_appointment_id: null },
      { when: "2026-12-15T10:00:00", appointment: "new-appointment" })).toEqual({ last_session_id: null, last_appointment_id: "new-appointment" });
  });
  it("does not replace a newer consultation with an older appointment", () => {
    expect(latestEncounter({ last_seen: "2026-12-15T10:00:00", last_session_id: "new-session", last_appointment_id: null },
      { when: "2026-12-01T10:00:00", appointment: "old-appointment" })).toEqual({});
  });
});