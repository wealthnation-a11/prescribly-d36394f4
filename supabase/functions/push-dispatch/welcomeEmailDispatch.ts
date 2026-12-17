// Sends the CEO welcome emails that are due, through the Resend connector.
// The database decides who is due (verified address, delay passed); nothing here takes a caller's input.
import { buildWelcomeEmail, WELCOME_DELAY_MINUTES, WELCOME_FROM } from './welcomeEmail.ts';

const GATEWAY_URL = 'https://connector-gateway.lovable.dev/resend';

type DueWelcome = { user_id: string; email: string; first_name: string };
declare const Deno: { env: { get(name: string): string | undefined } };
type Admin = {
  rpc(name: string, args: Record<string, number>): PromiseLike<{ data: unknown; error: unknown }>;
  from(name: string): {
    update(values: Record<string, string>): {
      eq(name: string, value: string): PromiseLike<{ error: { code?: string } | null }>;
    };
  };
};

export async function sendDueWelcomeEmails(admin: Admin): Promise<{ sent: number; failed: number }> {
  const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
  const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY');
  if (!LOVABLE_API_KEY || !RESEND_API_KEY) {
    console.error('welcome email: email sending is not set up');
    return { sent: 0, failed: 0 };
  }

  const { data, error } = await admin.rpc('claim_due_welcome_emails', { p_delay_minutes: WELCOME_DELAY_MINUTES, p_limit: 20 });
  if (error) throw error;
  const due = (data ?? []) as DueWelcome[];

  let sent = 0, failed = 0;
  for (const item of due) {
    const mail = buildWelcomeEmail(item.first_name ?? '');
    try {
      const res = await fetch(`${GATEWAY_URL}/emails`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          'X-Connection-Api-Key': RESEND_API_KEY,
          // A repeated attempt for the same person is not delivered twice.
          'Idempotency-Key': `welcome-${item.user_id}`,
        },
        body: JSON.stringify({ from: WELCOME_FROM, to: [item.email], subject: mail.subject, html: mail.html, text: mail.text }),
      });
      if (!res.ok) {
        failed++;
        // The claim stays in place, so this person is retried in a later run.
        console.error(`welcome email failed [${res.status}]: ${(await res.text()).slice(0, 300)}`);
        continue;
      }
      await res.body?.cancel();
      const { error: markErr } = await admin.from('welcome_emails').update({ sent_at: new Date().toISOString() }).eq('user_id', item.user_id);
      if (markErr) console.error('welcome email: could not record the send', markErr.code ?? 'unknown');
      sent++;
    } catch (e) {
      failed++;
      console.error('welcome email error', e instanceof Error ? e.name : 'unknown');
    }
  }
  return { sent, failed };
}
