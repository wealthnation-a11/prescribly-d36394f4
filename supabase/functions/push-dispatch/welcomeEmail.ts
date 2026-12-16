// The welcome email from the CEO: when it goes out, who it comes from and what it says.
// Pure, so the rules can be checked without the backend.

/** Minutes between an account's email being verified and the welcome email. */
export const WELCOME_DELAY_MINUTES = 5;
export const WELCOME_FROM = "Bonaventure Joshua Augustine <no-reply@prescriblycare.com>";
export const WELCOME_SUBJECT = "You're officially in good hands. Welcome to PrescriblyCare";
const SITE = "https://prescriblycare.com";

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));

const POINTS: { icon: string; title: string; text: string }[] = [
  {
    icon: "🩺",
    title: "Instant consultations",
    text: "Connect with licensed medical specialists over secure chat, phone or video in minutes, day or night. No queues, no hassle.",
  },
  {
    icon: "💊",
    title: "Medication at your doorstep",
    text: "Your prescribed medications are dispensed by accredited partner pharmacies and brought straight to you with tracked, discreet delivery.",
  },
  {
    icon: "🌿",
    title: "Daily wellness and rewards",
    text: "Earn points every day by hitting your hydration goals, keeping up your walking streak and relaxing with guided meditation.",
  },
  {
    icon: "🔒",
    title: "Total privacy",
    text: "Your health records, consultations and lab results are encrypted and protected by strict clinical-grade security.",
  },
];

export function buildWelcomeEmail(firstName: string): { subject: string; html: string; text: string } {
  const name = firstName.trim().slice(0, 80);
  const greeting = name ? `Hi ${name},` : "Hi there,";
  const p = 'style="margin:0 0 16px;line-height:1.6"';

  const html = `
<div style="background:#f1f5f9;padding:24px 12px">
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;background:#ffffff;border-radius:16px;overflow:hidden;color:#0f172a;font-size:16px">
    <div style="background:#1d4ed8;padding:24px 28px">
      <div style="color:#ffffff;font-size:22px;font-weight:700">PrescriblyCare</div>
      <div style="color:#dbeafe;font-size:13px;margin-top:4px">Doctor in your pocket</div>
    </div>
    <div style="padding:28px">
      <p ${p}>${escapeHtml(greeting)}</p>
      <p ${p}>I wanted to personally welcome you to PrescriblyCare.</p>
      <p ${p}>We all know how exhausting healthcare used to be: waking up sick, sitting in congested clinic waiting rooms for hours, and queuing at pharmacies just to get routine relief.</p>
      <p ${p}><strong>We built PrescriblyCare to change that forever.</strong></p>
      <p ${p}>From this moment on, world-class healthcare revolves around your schedule, your comfort and your home:</p>
      ${POINTS.map((pt) => `
      <div style="background:#eff6ff;border-radius:12px;padding:14px 16px;margin:0 0 10px;line-height:1.5">
        <strong>${pt.icon} ${pt.title}</strong><br>
        <span style="color:#334155;font-size:15px">${pt.text}</span>
      </div>`).join("")}
      <p style="margin:20px 0 16px;line-height:1.6">Take two minutes today to open your dashboard, set up your health profile or browse our specialists, so you're ready whenever you need us.</p>
      <p style="margin:0 0 24px;text-align:center">
        <a href="${SITE}/dashboard" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 28px;border-radius:999px">Open my dashboard</a>
      </p>
      <p ${p}>Welcome aboard. We are truly thrilled to have you with us!</p>
      <p style="margin:0 0 4px;line-height:1.6">With warm regards,</p>
      <p style="margin:0;line-height:1.6"><strong>Bonaventure Joshua Augustine</strong><br>
        Founder &amp; CEO, PrescriblyCare<br>
        <em>Doctor in your pocket</em><br>
        <a href="${SITE}" style="color:#1d4ed8">prescriblycare.com</a></p>
    </div>
  </div>
</div>`;

  const text = [
    greeting,
    "",
    "I wanted to personally welcome you to PrescriblyCare.",
    "",
    "We all know how exhausting healthcare used to be: waking up sick, sitting in congested clinic waiting rooms for hours, and queuing at pharmacies just to get routine relief.",
    "",
    "We built PrescriblyCare to change that forever.",
    "",
    "From this moment on, world-class healthcare revolves around your schedule, your comfort and your home:",
    "",
    ...POINTS.map((pt) => `- ${pt.title}: ${pt.text}`),
    "",
    "Take two minutes today to open your dashboard, set up your health profile or browse our specialists, so you're ready whenever you need us.",
    `${SITE}/dashboard`,
    "",
    "Welcome aboard. We are truly thrilled to have you with us!",
    "",
    "With warm regards,",
    "Bonaventure Joshua Augustine",
    "Founder & CEO, PrescriblyCare",
    "Doctor in your pocket",
    SITE,
  ].join("\n");

  return { subject: WELCOME_SUBJECT, html, text };
}
