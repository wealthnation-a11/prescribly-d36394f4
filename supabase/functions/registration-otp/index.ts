// Patient sign-up email verification.
//  - action "send":   emails a 6-digit code with Resend (10-minute expiry).
//  - action "verify": checks the code and only then creates the account.
// Public by design (the person has no account yet); the caller is proven by the emailed code.
import { createClient } from "npm:@supabase/supabase-js@2";
import { corsHeaders } from "npm:@supabase/supabase-js@2/cors";
import { z } from "npm:zod@3.23.8";

const GATEWAY_URL = "https://connector-gateway.lovable.dev/resend";
const FROM = "PrescriblyCare <no-reply@prescriblycare.com>";
// Used only while prescriblycare.com is not yet verified with Resend. Resend delivers from this
// sender to the Resend account owner's own address only, so the code still proves email ownership.
const FALLBACK_FROM = "PrescriblyCare <onboarding@resend.dev>";
const CODE_TTL_MINUTES = 10;
const RESEND_COOLDOWN_SECONDS = 60;
const MAX_SENDS_PER_HOUR = 5;
const MAX_ATTEMPTS = 5;

const email = z.string().trim().toLowerCase().email().max(254);
const SendSchema = z.object({
  action: z.literal("send"),
  email,
  first_name: z.string().trim().min(1).max(80),
});
const VerifySchema = z.object({
  action: z.literal("verify"),
  email,
  code: z.string().regex(/^\d{6}$/, "Enter the 6-digit code"),
  password: z.string().min(8).max(72),
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().min(1).max(80),
  phone: z.string().trim().min(6).max(25).regex(/^[+\d][\d\s()-]+$/, "Enter a valid phone number"),
  gender: z.enum(["male", "female", "other", "prefer_not_to_say"]),
});
const BodySchema = z.discriminatedUnion("action", [SendSchema, VerifySchema]);

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function hashCode(code: string, mail: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? ""),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${mail}:${code}`));
  return Array.from(new Uint8Array(sig)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

function newCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, "0");
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const parsed = BodySchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return json({ error: "Please check the details you entered.", fields: parsed.error.flatten().fieldErrors }, 400);
    const body = parsed.data;

    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
      auth: { persistSession: false },
    });

    const { data: existingProfile } = await admin.from("profiles").select("id").eq("email", body.email).limit(1);
    if (existingProfile?.length) {
      return json({ error: "An account with this email already exists. Please sign in instead." }, 409);
    }

    if (body.action === "send") {
      const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
      const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
      if (!LOVABLE_API_KEY || !RESEND_API_KEY) return json({ error: "Email sending is not set up yet." }, 500);

      const { data: row } = await admin.from("registration_otps").select("*").eq("email", body.email).maybeSingle();
      const now = Date.now();
      let sendCount = 1;
      if (row) {
        const sinceLast = (now - new Date(row.last_sent_at).getTime()) / 1000;
        if (sinceLast < RESEND_COOLDOWN_SECONDS) {
          return json({ error: `Please wait ${Math.ceil(RESEND_COOLDOWN_SECONDS - sinceLast)} seconds before asking for a new code.` }, 429);
        }
        const withinHour = now - new Date(row.created_at).getTime() < 60 * 60 * 1000;
        sendCount = withinHour ? row.send_count + 1 : 1;
        if (sendCount > MAX_SENDS_PER_HOUR) {
          return json({ error: "Too many codes requested. Please try again in an hour." }, 429);
        }
      }

      const code = newCode();
      const record = {
        email: body.email,
        code_hash: await hashCode(code, body.email),
        expires_at: new Date(now + CODE_TTL_MINUTES * 60 * 1000).toISOString(),
        attempts: 0,
        send_count: sendCount,
        last_sent_at: new Date(now).toISOString(),
        ...(sendCount === 1 ? { created_at: new Date(now).toISOString() } : {}),
      };
      const { error: saveErr } = await admin.from("registration_otps").upsert(record, { onConflict: "email" });
      if (saveErr) {
        console.error("otp save failed", saveErr.message);
        return json({ error: "We couldn't prepare your code. Please try again." }, 500);
      }

      const html = `
        <div style="font-family:Arial,Helvetica,sans-serif;max-width:480px;margin:0 auto;padding:24px;color:#0f172a">
          <h2 style="color:#1d4ed8;margin:0 0 8px">PrescriblyCare</h2>
          <p>Hi ${escapeHtml(body.first_name)},</p>
          <p>Use this code to verify your email and finish creating your account:</p>
          <p style="font-size:32px;font-weight:700;letter-spacing:8px;background:#eff6ff;border-radius:12px;padding:16px;text-align:center;color:#1d4ed8">${code}</p>
          <p>The code expires in ${CODE_TTL_MINUTES} minutes. If you didn't ask for it, you can ignore this email.</p>
          <p style="color:#64748b;font-size:12px">Doctor in your pocket</p>
        </div>`;
      const sendFrom = (from: string) =>
        fetch(`${GATEWAY_URL}/emails`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "X-Connection-Api-Key": RESEND_API_KEY,
          },
          body: JSON.stringify({
            from,
            to: [body.email],
            subject: `${code} is your PrescriblyCare verification code`,
            html,
            text: `Your PrescriblyCare verification code is ${code}. It expires in ${CODE_TTL_MINUTES} minutes.`,
          }),
        });
      let res = await sendFrom(FROM);
      let domainPending = false;
      if (res.status === 403) {
        // The sending domain is not verified yet.
        domainPending = true;
        console.error(`Resend refused the sender domain [403]: ${await res.text()}`);
        res = await sendFrom(FALLBACK_FROM);
      }
      if (!res.ok) {
        console.error(`Resend request failed [${res.status}]: ${await res.text()}`);
        // Let the person retry straight away when the email never left.
        await admin.from("registration_otps").delete().eq("email", body.email);
        return json({
          error: domainPending
            ? "Sign-up emails are not switched on yet for this address. Please try again later."
            : "We couldn't send the verification email. Please try again shortly.",
        }, 502);
      }
      return json({ success: true, expires_in_minutes: CODE_TTL_MINUTES });
    }

    // ---- verify ----
    const { data: row } = await admin.from("registration_otps").select("*").eq("email", body.email).maybeSingle();
    if (!row) return json({ error: "Please request a verification code first." }, 400);
    if (new Date(row.expires_at).getTime() < Date.now()) return json({ error: "This code has expired. Request a new one." }, 400);
    if (row.attempts >= MAX_ATTEMPTS) return json({ error: "Too many wrong attempts. Request a new code." }, 429);

    if ((await hashCode(body.code, body.email)) !== row.code_hash) {
      await admin.from("registration_otps").update({ attempts: row.attempts + 1 }).eq("email", body.email);
      const left = MAX_ATTEMPTS - row.attempts - 1;
      return json({ error: left > 0 ? `That code is not correct. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many wrong attempts. Request a new code." }, 400);
    }

    const { data: created, error: createErr } = await admin.auth.admin.createUser({
      email: body.email,
      password: body.password,
      email_confirm: true,
      // Marks that this email was proven with the emailed code (not editable by the user).
      app_metadata: { email_code_verified: true },
      user_metadata: { first_name: body.first_name, last_name: body.last_name, phone: body.phone, role: "patient" },
    });
    if (createErr || !created.user) {
      const exists = /already|registered|exists/i.test(createErr?.message ?? "");
      console.error("account creation failed", createErr?.message);
      return json(
        { error: exists ? "An account with this email already exists. Please sign in instead." : "We couldn't create your account. Please try again." },
        exists ? 409 : 500,
      );
    }
    await admin.from("profiles").update({ gender: body.gender, phone: body.phone }).eq("user_id", created.user.id);
    // Link any partner invitation sent to this proven email address.
    const { error: claimErr } = await admin.rpc("claim_verified_partner_invites", { _user_id: created.user.id });
    if (claimErr) console.error("partner invite link failed", claimErr.message);
    await admin.from("registration_otps").delete().eq("email", body.email);
    return json({ success: true });
  } catch (err) {
    console.error("registration-otp error", err instanceof Error ? err.message : err);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});
