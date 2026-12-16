import { describe, expect, it } from "vitest";
import { doctorHome } from "./doctorAccess";

describe("doctor area access", () => {
  it("opens the dashboard only for an approved doctor", () => {
    expect(doctorHome("doctor", "approved")).toBe("dashboard");
  });
  it("sends a waiting or declined applicant to the review screen", () => {
    expect(doctorHome("patient", "pending")).toBe("pending");
    expect(doctorHome("patient", "rejected")).toBe("pending");
    expect(doctorHome("doctor", "pending")).toBe("pending");
  });
  it("gives no doctor access to an account that never applied", () => {
    expect(doctorHome("patient", null)).toBe("none");
    expect(doctorHome("doctor", null)).toBe("none");
  });
});
