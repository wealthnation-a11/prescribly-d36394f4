// Hands signed-in people short-lived links to the artwork of banners that are switched on.
// Administrators also get the artwork of hidden banners, for the banner manager.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

const Body = z.object({}).strict();
const LINK_SECONDS = 600;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const auth = req.headers.get('Authorization');
    if (!auth) return json({ error: 'Unauthorized' }, 401);
    const url = Deno.env.get('SUPABASE_URL')!;
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return json({ error: 'Unauthorized' }, 401);

    const parsed = Body.safeParse(await req.json().catch(() => ({})));
    if (!parsed.success) return json({ error: parsed.error.flatten() }, 400);

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const { data: roles } = await admin.from('user_roles').select('role').eq('user_id', user.id).eq('role', 'admin').limit(1);
    const isAdmin = (roles ?? []).length > 0;

    let q = admin.from('promo_banners').select('image_path').not('image_path', 'is', null).order('id').limit(500);
    if (!isAdmin) q = q.eq('is_active', true);
    const { data: rows, error } = await q;
    if (error) throw error;
    const paths = [...new Set((rows ?? []).map((r: { image_path: string | null }) => r.image_path).filter(Boolean) as string[])];
    if (!paths.length) return json({ links: {} });

    const { data: signed, error: signError } = await admin.storage.from('promo-banners').createSignedUrls(paths, LINK_SECONDS);
    if (signError) throw signError;
    const links: Record<string, string> = {};
    for (const s of signed ?? []) if (s.path && s.signedUrl && !s.error) links[s.path] = s.signedUrl;
    return json({ links });
  } catch (e) {
    console.error('promo-banner-images error', (e as { code?: string })?.code ?? 'unknown');
    return json({ error: 'Internal error' }, 500);
  }
});
