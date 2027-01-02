import { describe, expect, it } from "vitest";
import { searchRecords, shareStatus } from "./passport";

const now = new Date("2027-01-02T08:00:00Z");
describe("Health Passport sharing countdown", () => {
  it("counts down days, hours and minutes while access is open", () => {
    expect(shareStatus({ expires_at: "2027-01-04T11:00:00Z" }, now)).toEqual({ state: "active", label: "Access ends in 2 days 3 hours" });
    expect(shareStatus({ expires_at: "2027-01-02T13:10:00Z" }, now)).toEqual({ state: "active", label: "Access ends in 5 hours 10 minutes" });
    expect(shareStatus({ expires_at: "2027-01-02T08:01:30Z" }, now)).toEqual({ state: "active", label: "Access ends in 1 minute" });
    expect(shareStatus({ expires_at: "2027-01-02T08:00:20Z" }, now).label).toBe("Access ends in less than a minute");
  });
  it("closes access at the expiry time and when the patient revokes it", () => {
    expect(shareStatus({ expires_at: "2027-01-02T08:00:00Z" }, now).state).toBe("expired");
    expect(shareStatus({ expires_at: "2027-01-09T08:00:00Z", revoked_at: "2027-01-02T07:00:00Z" }, now)).toEqual({ state: "revoked", label: "Access revoked" });
  });
});
describe("Health Passport search", () => {
  const records = [
    { title: "Amoxicillin", subtitle: "500 mg · twice daily", status: "Active" },
    { title: "Full blood count", subtitle: "Laboratory record" },
    { title: "Doctor consultation", subtitle: "video" },
  ];
  it("finds records by any typed word, ignoring capitals", () => {
    expect(searchRecords(records, "BLOOD").map((r) => r.title)).toEqual(["Full blood count"]);
    expect(searchRecords(records, "amox active").map((r) => r.title)).toEqual(["Amoxicillin"]);
    expect(searchRecords(records, "amox video")).toEqual([]);
  });
  it("shows everything when the search box is empty", () => {
    expect(searchRecords(records, "  ")).toHaveLength(3);
  });
});
