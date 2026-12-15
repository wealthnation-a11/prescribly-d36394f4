import { describe, it, expect } from "vitest";
import { normalizeReferralCode } from "./referral";
import { referralLink } from "./ambassador";

describe("ambassador links", () => {
  it("shares the link as site address / unique code", () => {
    expect(referralLink("PC-ADE82", "https://prescriblycare.com")).toBe("https://prescriblycare.com/PC-ADE82");
  });
  it("recognises a code typed in any letter case", () => {
    expect(normalizeReferralCode("pc-ade82")).toBe("PC-ADE82");
    expect(normalizeReferralCode(" PC-ADE82 ")).toBe("PC-ADE82");
  });
  it("does not treat ordinary page names as codes", () => {
    for (const path of ["about", "login", "PC-", "PC-12345", "admin", undefined, ""]) {
      expect(normalizeReferralCode(path)).toBeNull();
    }
  });
});
