import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

// Resolve the caller: either the platform service or a signed-in user.
async function getCaller(req: Request): Promise<{ userId: string | null; isService: boolean }> {
  const auth = req.headers.get('Authorization') ?? '';
  if (SERVICE_KEY && auth === `Bearer ${SERVICE_KEY}`) return { userId: null, isService: true };
  if (!auth) return { userId: null, isService: false };
  const client = createClient(SUPABASE_URL, ANON_KEY, { global: { headers: { Authorization: auth } } });
  const { data } = await client.auth.getUser();
  return { userId: data?.user?.id ?? null, isService: false };
}

const requestSchema = z.object({
  event_type: z.enum(['call_started', 'call_ended']),
  entity_id: z.string().uuid(),
  event_data: z.object({
    appointment_id: z.string().uuid().optional(),
    call_type: z.enum(['voice', 'video']).optional(),
    duration_seconds: z.number().int().min(0).max(86400).optional(),
  }).optional(),
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { userId, isService } = await getCaller(req);
    if (!isService && !userId) {
      return new Response(
        JSON.stringify({ error: 'Authentication required' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

    const body = await req.json();
    const validation = requestSchema.safeParse(body);
    if (!validation.success) {
      return new Response(
        JSON.stringify({ error: 'Invalid input', details: validation.error.errors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { event_type, entity_id, event_data } = validation.data;
    let safeEventData: Record<string, unknown> = event_data || {};

    if (!isService) {
      const { data: callSession, error: callSessionError } = await supabase
        .from('call_sessions')
        .select('caller_id, receiver_id, appointment_id, call_type')
        .eq('id', entity_id)
        .maybeSingle();

      if (
        callSessionError
        || !callSession
        || (callSession.caller_id !== userId && callSession.receiver_id !== userId)
        || (event_data?.appointment_id && event_data.appointment_id !== callSession.appointment_id)
        || (event_data?.call_type && callSession.call_type && event_data.call_type !== callSession.call_type)
      ) {
        return new Response(
          JSON.stringify({ error: 'Forbidden: call record is not in your care' }),
          { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      safeEventData = event_type === 'call_started'
        ? { appointment_id: callSession.appointment_id, call_type: callSession.call_type, actor_id: userId }
        : { call_type: callSession.call_type, duration_seconds: event_data?.duration_seconds ?? null, actor_id: userId };
    }

    const { data: log, error } = await supabase
      .from('monitoring_logs')
      .insert({
        event_type,
        entity_id,
        event_data: safeEventData,
        success: true,
        error_message: null,
        latency_ms: null,
        created_at: new Date().toISOString()
      })
      .select()
      .single();

    if (error) {
      console.error('Error logging monitoring event:', error.message);
      return new Response(
        JSON.stringify({ error: 'Failed to log monitoring event' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ success: true, id: log.id }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in log-monitoring-event:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
