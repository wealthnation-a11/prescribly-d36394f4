import { describe, it, expect } from "vitest";
import { milestone, REFERRAL_REWARD_NAIRA, WITHDRAWAL_MIN_PATIENTS, referralLink } from "./ambassador";

describe("ambassador program rules", () => {
  it("pays ₦500 per completed consultation and needs 5 patients to withdraw", () => {
    expect(REFERRAL_REWARD_NAIRA).toBe(500);
    expect(WITHDRAWAL_MIN_PATIENTS).toBe(5);
  });
  it("keeps withdrawal locked below 5 referred patients with completed consultations", () => {
    expect(milestone(3)).toMatchObject({ done: 3, target: 5, unlocked: false, remaining: 2, percent: 60 });
    expect(milestone(4).unlocked).toBe(false);
  });
  it("unlocks withdrawal at 5 patients", () => {
    expect(milestone(5)).toMatchObject({ unlocked: true, remaining: 0, percent: 100 });
    expect(milestone(9).done).toBe(5);
  });
  it("builds the share link with ?ref=CODE", () => {
    expect(referralLink("PC-ADE82", "https://prescriblycare.com")).toBe("https://prescriblycare.com/?ref=PC-ADE82");
  });
});
