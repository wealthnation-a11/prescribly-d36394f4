import { describe, expect, it } from "vitest";
import { listedPrice, needsRate, subscriptionPeriod } from "../../supabase/functions/_shared/pricing";

describe("checkout price list", () => {
  it("charges the fixed consultation fee in naira and the base fee in dollars", () => {
    expect(listedPrice("consultation", undefined, "NGN", null)).toBe(3500);
    expect(listedPrice("consultation", undefined, "USD", null)).toBe(7);
    expect(listedPrice("subscription", "yearly", "USD", null)).toBe(70);
  });

  it("refuses a currency the server has no exchange rate for", () => {
    expect(listedPrice("subscription", "monthly", "NGN", null)).toBeNull();
    expect(listedPrice("subscription", "monthly", "XOF", 0)).toBeNull();
    expect(listedPrice("consultation", undefined, "ngn", null)).toBeNull();
    expect(needsRate("subscription", "NGN")).toBe(true);
    expect(needsRate("consultation", "NGN")).toBe(false);
  });

  it("prices other currencies from the stored rate", () => {
    expect(listedPrice("subscription", "monthly", "GHS", 0.07)).toBe(100);
  });
});

describe("subscription period", () => {
  it("runs from the payment date, so confirming again adds no time", () => {
    const paid = new Date("2026-01-10T08:00:00Z");
    const first = subscriptionPeriod("monthly", paid);
    const again = subscriptionPeriod("monthly", paid);
    expect(first.expiresAt.toISOString()).toBe("2026-02-10T08:00:00.000Z");
    expect(again.expiresAt.getTime()).toBe(first.expiresAt.getTime());
    expect(subscriptionPeriod("yearly", paid).expiresAt.toISOString()).toBe("2027-01-10T08:00:00.000Z");
  });
});
