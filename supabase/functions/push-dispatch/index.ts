import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { runPhase3 } from '../_shared/phase3Dispatch.ts';
// Sends the phone alerts and the CEO welcome emails that are due. Called on a timer by the platform
// scheduler only; it never accepts a caller-chosen recipient or text.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { z } from 'npm:zod@3.23.8';
import webpush from 'npm:web-push@3.6.7';
import { authenticateCronRequest } from '../_shared/cron-auth.ts';
import { sendDueWelcomeEmails } from './welcomeEmailDispatch.ts';
import { sendOnboardingEmails } from '../_shared/onboardingEmails.ts';
import { isAllowedPushEndpoint } from '../_shared/pushEndpoint.ts';

const Body = z.object({}).passthrough();
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

type Due = { id: string; user_id: string | null; tag: string; title: string; body: string; url: string | null; stale: boolean };
type Sub = { id: string; user_id: string; endpoint: string; p256dh: string | null; auth: string | null };

const PAGE = 1000;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers:corsHeaders});
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const denied = authenticateCronRequest(req);
  if (denied) return denied;

  try {
    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);

    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const phase3 = await runPhase3(admin).catch(() => ({prepared:0,sent:0,failed:1}));
    // Welcome emails share this once-a-minute run; a problem there never holds up phone alerts.
    const onboarding = await sendOnboardingEmails(admin).catch(() => ({ sent: 0, failed: 1 }));
    console.log('onboarding email check', JSON.stringify(onboarding));
    const welcome = await sendDueWelcomeEmails(admin).catch((e) => {
      console.error('welcome email run failed', (e as { code?: string })?.code ?? 'unknown');
      return { sent: 0, failed: 0 };
    });
    // Counts only: no addresses, names or health details in scheduled-run logs.
    console.log('welcome email check', JSON.stringify(welcome));

    const { data, error } = await admin.rpc('claim_due_pushes', { p_limit: 300 });
    if (error) throw error;

    // Alerts more than 90 minutes late are dropped rather than sent out of context.
    const due = ((data ?? []) as Due[]).filter((d) => !d.stale);
    if (!due.length) return json({ due: 0, sent: 0, welcome, onboarding, phase3 });

    webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);

    const loadSubs = async (userIds: string[] | null): Promise<Sub[]> => {
      const all: Sub[] = [];
      for (let from = 0; ; from += PAGE) {
        let q = admin.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth').order('id').range(from, from + PAGE - 1);
        if (userIds) q = q.in('user_id', userIds);
        const { data: rows, error: e } = await q;
        if (e) throw e;
        all.push(...((rows ?? []) as Sub[]));
        if (!rows || rows.length < PAGE) break;
      }
      return all.filter((s) => s.p256dh && s.auth && s.p256dh !== 'native-android' && isAllowedPushEndpoint(s.endpoint));
    };

    const personal = due.filter((d) => d.user_id);
    const everyone = due.filter((d) => !d.user_id);
    const userIds = [...new Set(personal.map((d) => d.user_id as string))];
    const subs = everyone.length ? await loadSubs(null) : userIds.length ? await loadSubs(userIds) : [];
    const byUser = new Map<string, Sub[]>();
    for (const s of subs) byUser.set(s.user_id, [...(byUser.get(s.user_id) ?? []), s]);

    const jobs: { sub: Sub; item: Due }[] = [];
    for (const item of personal) for (const sub of byUser.get(item.user_id as string) ?? []) jobs.push({ sub, item });
    for (const item of everyone) for (const sub of subs) jobs.push({ sub, item });

    let sent = 0, failed = 0;
    const dead = new Set<string>();
    for (let i = 0; i < jobs.length; i += 50) {
      await Promise.all(jobs.slice(i, i + 50).map(async ({ sub, item }) => {
        if (dead.has(sub.id)) return;
        const reminder = !item.tag.startsWith('n:') && !item.tag.startsWith('b:');
        try {
          await webpush.sendNotification(
            { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh!, auth: sub.auth! } },
            JSON.stringify({ title: item.title, body: item.body, url: item.url ?? '/', tag: item.tag, type: reminder ? 'reminder' : 'notice' }),
            { TTL: 3600, urgency: 'high' },
          );
          sent++;
        } catch (e) {
          const status = (e as { statusCode?: number })?.statusCode;
          if (status === 404 || status === 410) dead.add(sub.id);
          else { failed++; console.error('push failed', status ?? 'unknown'); }
        }
      }));
    }
    if (dead.size) await admin.from('push_subscriptions').delete().in('id', [...dead]);

    // Counts only: alert text can hold health details and is never logged.
    return json({ due: due.length, sent, failed, removed: dead.size, welcome, onboarding, phase3 });
  } catch (e) {
    console.error('push-dispatch error', (e as { code?: string })?.code ?? 'unknown');
    return json({ error: 'Internal error' }, 500);
  }
});
