import { storedAppointmentTime } from '../_shared/appointmentTime.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// No request body needed - this is a cron/scheduled function
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
  // Scheduled/platform function: only the platform service may invoke it.
  const authHeader = req.headers.get('Authorization') ?? '';
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  if (!serviceKey || authHeader !== `Bearer ${serviceKey}`) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const soon = new Date();
    soon.setMinutes(soon.getMinutes() + 30);

    const { data: appointments, error } = await supabase
      .from('appointments')
      .select(`id, patient_id, doctor_id, scheduled_date, scheduled_time, status, profiles!appointments_doctor_id_fkey(first_name, last_name)`)
      .eq('status', 'approved')
      .gte('scheduled_date', new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' }))
      .lte('scheduled_date', soon.toLocaleDateString('en-CA', { timeZone: 'Africa/Lagos' }));

    if (error) throw error;

    const remindersSent = [];

    for (const appointment of appointments || []) {
      const combined = storedAppointmentTime(appointment);
      if (!combined) continue;
      // Existing appointment scheduling uses the clinic calendar in Lagos.
      const start = new Date(combined.replace(' ','T') + ':00+01:00');
      const fireAt = new Date(start.getTime() - 30 * 60000);
      if (fireAt.getTime() < Date.now() - 70000 || start > soon) continue;
      const {error: pushError} = await supabase.from('scheduled_push').upsert({
        user_id: appointment.patient_id, tag: `appt:${appointment.id}`,
        title: 'Consultation in 30 minutes', body: `Your consultation starts at ${appointment.scheduled_time}. Open PrescriblyCare to get ready.`,
        url:'/book-appointment',fire_at:fireAt.toISOString(),repeat_daily:false,
      }, {onConflict:'user_id,tag',ignoreDuplicates:true});
      if (!pushError) remindersSent.push(appointment.id);
    }

    return new Response(
      JSON.stringify({ success: true, reminders_sent: remindersSent.length, appointments_checked: appointments?.length || 0 }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
