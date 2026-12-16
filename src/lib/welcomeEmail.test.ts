import { describe, expect, it } from "vitest";
import { buildWelcomeEmail, WELCOME_DELAY_MINUTES, WELCOME_FROM } from "../../supabase/functions/push-dispatch/welcomeEmail";

describe("CEO welcome email", () => {
  it("goes out 5 minutes after the email address is verified", () => {
    expect(WELCOME_DELAY_MINUTES).toBe(5);
  });

  it("comes from the CEO by name, without a Dr. title, at the PrescriblyCare address", () => {
    expect(WELCOME_FROM).toBe("Bonaventure Joshua Augustine <no-reply@prescriblycare.com>");
    const mail = buildWelcomeEmail("Ada");
    expect(`${mail.html}${mail.text}`).not.toMatch(/Dr\.?\s+Bonaventure/i);
    expect(mail.text).toContain("Founder & CEO, PrescriblyCare");
  });

  it("greets the person by first name and cannot be broken by what they typed", () => {
    expect(buildWelcomeEmail("Ada").text.startsWith("Hi Ada,")).toBe(true);
    expect(buildWelcomeEmail("  ").text.startsWith("Hi there,")).toBe(true);
    const html = buildWelcomeEmail('<img src=x onerror="alert(1)">').html;
    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
  });
});
