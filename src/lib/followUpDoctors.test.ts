import { describe, expect, it } from "vitest";
import { followUpDoctors, followUpLink } from "./followUpDoctors";

const ada = { doctor_id: "a", name: "Dr. Ada", specialization: "GP", last_visit: "2027-01-01T10:00:00Z" };
const bola = { doctor_id: "b", name: "Dr. Bola", specialization: "Cardiology", last_visit: "2026-12-20T10:00:00Z" };
const chi = { doctor_id: "c", name: "Dr. Chi", specialization: "Dermatology", last_visit: "2026-12-28T10:00:00Z" };

describe("continue with your last doctor", () => {
  it("offers only the last doctor when she has consulted one doctor", () => {
    expect(followUpDoctors({ doctor_id: "a", name: "Dr. Ada" }, [ada]).map((d) => d.doctor_id)).toEqual(["a"]);
  });
  it("lists every previously consulted doctor once, last doctor first", () => {
    expect(followUpDoctors({ doctor_id: "b", name: "Dr. Bola" }, [ada, bola, chi, ada]).map((d) => d.doctor_id)).toEqual(["b", "a", "c"]);
  });
  it("still offers the last doctor when her history cannot be loaded", () => {
    expect(followUpDoctors({ doctor_id: "b", name: "Dr. Bola" }, [])).toEqual([expect.objectContaining({ doctor_id: "b", name: "Dr. Bola" })]);
  });
  it("offers nothing when there is no doctor at all", () => {
    expect(followUpDoctors(null, [])).toEqual([]);
  });
  it("opens a new booking with the chosen doctor", () => {
    expect(followUpLink("b")).toBe("/consultation?doctor=b");
  });
});
