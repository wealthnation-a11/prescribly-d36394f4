import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendDueWelcomeEmails } from "../../supabase/functions/push-dispatch/welcomeEmailDispatch";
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


describe("welcome email dispatch", () => {
  beforeEach(() => {
    vi.stubGlobal("Deno", { env: { get: () => "test-only" } });
  });
  afterEach(() => vi.unstubAllGlobals());

  function backend(rows: unknown[] = [{ user_id: "new-person", email: "person@example.com", first_name: "Ada" }]) {
    const eq = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn(() => ({ eq }));
    const from = vi.fn(() => ({ update }));
    const rpc = vi.fn().mockResolvedValue({ data: rows, error: null });
    return { admin: { rpc, from } as unknown as Parameters<typeof sendDueWelcomeEmails>[0], rpc, update, eq };
  }

  it("sends only server-approved due recipients and records success", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const b = backend();
    expect(await sendDueWelcomeEmails(b.admin)).toEqual({ sent: 1, failed: 0 });
    expect(b.rpc).toHaveBeenCalledWith("claim_due_welcome_emails", { p_delay_minutes: 5, p_limit: 20 });
    const [url, request] = fetcher.mock.calls[0];
    expect(url).toBe("https://connector-gateway.lovable.dev/resend/emails");
    expect(JSON.parse(request.body).to).toEqual(["person@example.com"]);
    expect(request.headers["Idempotency-Key"]).toBe("welcome-new-person");
    expect(b.eq).toHaveBeenCalledWith("user_id", "new-person");
  });

  it("does not mark a failed email as sent, so the server can retry it", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("temporarily unavailable", { status: 503 })));
    const b = backend();
    expect(await sendDueWelcomeEmails(b.admin)).toEqual({ sent: 0, failed: 1 });
    expect(b.update).not.toHaveBeenCalled();
  });

  it("uses the same delivery key on a retry, preventing duplicate emails", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    await sendDueWelcomeEmails(backend().admin);
    await sendDueWelcomeEmails(backend().admin);
    expect(fetcher.mock.calls.map((call) => call[1].headers["Idempotency-Key"])).toEqual(["welcome-new-person", "welcome-new-person"]);
  });

  it("does not contact Resend when there are no due welcome emails", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(await sendDueWelcomeEmails(backend([]).admin)).toEqual({ sent: 0, failed: 0 });
    expect(fetcher).not.toHaveBeenCalled();
  });
});
