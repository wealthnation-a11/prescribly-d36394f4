import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Validation schemas
const appointmentUpdateSchema = z.object({
  status: z.enum(['pending', 'approved', 'cancelled', 'completed'], { message: "Invalid status" }),
  notes: z.string().max(2000, "Notes too long").optional()
});

const appointmentListSchema = z.object({
  status: z.enum(['pending', 'approved', 'cancelled', 'completed']).optional(),
  date_from: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Invalid date format").optional(),
  date_to: z.string().regex(/^\d{4}-\d{2}-\d{2}/, "Invalid date format").optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Verify admin access
    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid token' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // Admin rights come from the protected roles table, so a removed admin loses access at once.
    const { data: adminRole } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', user.id)
      .eq('role', 'admin')
      .maybeSingle();

    if (!adminRole) {
      return new Response(JSON.stringify({ error: 'Admin access required' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const url = new URL(req.url);
    const method = req.method;
    const body = method !== 'GET' ? await req.json() : {};
    const { action } = body;
    const pathId = url.pathname.split('/').pop();
    const appointmentId = body.appointmentId ?? (pathId === 'admin-appointments' ? undefined : pathId);

    // Validate appointment ID if present
    if (appointmentId && appointmentId !== 'admin-appointments') {
      const uuidSchema = z.string().uuid();
      const validation = uuidSchema.safeParse(appointmentId);
      if (!validation.success) {
        return new Response(JSON.stringify({ error: 'Invalid appointment ID format' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    if ((method === 'POST' && action === 'list') || (method === 'GET' && !appointmentId)) {
      // Validate list parameters
      const listData = {
        status: body.status ?? url.searchParams.get('status') ?? undefined,
        date_from: body.date_from ?? url.searchParams.get('date_from') ?? undefined,
        date_to: body.date_to ?? url.searchParams.get('date_to') ?? undefined,
        page: body.page ?? url.searchParams.get('page') ?? undefined,
        limit: body.limit ?? url.searchParams.get('limit') ?? undefined,
      };

      const validation = appointmentListSchema.safeParse(listData);
      if (!validation.success) {
        return new Response(JSON.stringify({ 
          error: 'Validation failed', 
          details: validation.error.issues.map(i => ({ path: i.path.join('.'), message: i.message }))
        }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const { status, date_from: dateFrom, date_to: dateTo, page, limit } = validation.data;
      
      const offset = (page - 1) * limit;
      
      let query = supabase
        .from('appointments')
        .select(`
          id, scheduled_date, scheduled_time, status, consultation_fee:payment_amount, 
          notes, created_at, patient_id, doctor_id
        `, { count: 'exact' })
        .range(offset, offset + limit - 1)
        .order('scheduled_date', { ascending: false })
        .order('scheduled_time', { ascending: false })
        .order('id', { ascending: true });

      if (status) {
        query = query.eq('status', status);
      }

      if (dateFrom) {
        query = query.gte('scheduled_date', dateFrom);
      }

      if (dateTo) {
        query = query.lte('scheduled_date', dateTo);
      }

      const { data: appointments, error, count } = await query;

      if (error) throw error;

      // Fetch patient and doctor profiles separately
      const appointmentsWithProfiles = await Promise.all(
        (appointments || []).map(async (appointment) => {
          const [{ data: patient }, { data: doctor }] = await Promise.all([
            supabase
              .from('profiles')
              .select('user_id, first_name, last_name, email')
              .eq('user_id', appointment.patient_id)
              .maybeSingle(),
            supabase
              .from('profiles')
              .select('user_id, first_name, last_name, email')
              .eq('user_id', appointment.doctor_id)
              .maybeSingle()
          ]);
          
          return {
            ...appointment,
            scheduled_time: appointment.scheduled_time?.includes('T') ? appointment.scheduled_time : `${appointment.scheduled_date}T${appointment.scheduled_time || '09:00:00'}`,
            patient_name: `${patient?.first_name ?? ''} ${patient?.last_name ?? ''}`.trim() || 'Patient',
            doctor_name: `${doctor?.first_name ?? ''} ${doctor?.last_name ?? ''}`.trim() || 'Doctor',
            patient: patient || { user_id: appointment.patient_id, first_name: '', last_name: '', email: '' },
            doctor: doctor || { user_id: appointment.doctor_id, first_name: '', last_name: '', email: '' }
          };
        })
      );

      const { data: stats, error: statsError } = await supabase.rpc('admin_appointment_stats');
      if (statsError) throw statsError;

      return new Response(JSON.stringify({
        appointments: appointmentsWithProfiles,
        total: count || 0,
        page,
        totalPages: Math.ceil((count || 0) / limit),
        stats
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });

    } else if (((method === 'POST' && action === 'update') || method === 'PUT') && appointmentId) {
      // Update appointment status
      const validation = appointmentUpdateSchema.safeParse(body);
      if (!validation.success) return new Response(JSON.stringify({ error: 'Invalid appointment update' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
      const { status, notes } = validation.data;

      const { data: updatedAppointment, error } = await supabase
        .from('appointments')
        .update({ 
          status,
          notes: notes || null,
          updated_at: new Date().toISOString()
        })
        .eq('id', appointmentId)
        .select('id, status, scheduled_time, patient_id, doctor_id')
        .single();

      if (error) throw error;

      // Fetch patient and doctor profiles separately
      const [{ data: patient }, { data: doctor }] = await Promise.all([
        supabase
          .from('profiles')
          .select('user_id, first_name, last_name, email')
          .eq('user_id', updatedAppointment.patient_id)
          .maybeSingle(),
        supabase
          .from('profiles')
          .select('user_id, first_name, last_name, email')
          .eq('user_id', updatedAppointment.doctor_id)
          .maybeSingle()
      ]);

      const appointmentWithProfiles = {
        ...updatedAppointment,
        patient: patient || { user_id: updatedAppointment.patient_id, first_name: '', last_name: '', email: '' },
        doctor: doctor || { user_id: updatedAppointment.doctor_id, first_name: '', last_name: '', email: '' }
      };

      // Create notification for patient and doctor
      const notificationMessage = `Your appointment has been ${status} by admin.${notes ? ` Note: ${notes}` : ''}`;
      
      await Promise.all([
        // Notify patient
        supabase.from('notifications').insert({
          user_id: appointmentWithProfiles.patient.user_id,
          type: 'appointment_status',
          title: `Appointment ${status.charAt(0).toUpperCase() + status.slice(1)}`,
          message: notificationMessage,
          data: { appointment_id: appointmentId, status, admin_notes: notes }
        }),
        // Notify doctor
        supabase.from('notifications').insert({
          user_id: appointmentWithProfiles.doctor.user_id,
          type: 'appointment_status',
          title: `Appointment ${status.charAt(0).toUpperCase() + status.slice(1)}`,
          message: notificationMessage,
          data: { appointment_id: appointmentId, status, admin_notes: notes }
        })
      ]);

      return new Response(JSON.stringify({
        success: true,
        appointment: appointmentWithProfiles,
        message: `Appointment ${status} successfully`
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });

    } else {
      return new Response(JSON.stringify({ error: 'Method not allowed' }), {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

  } catch (error) {
    console.error('admin-appointments request failed');
    return new Response(JSON.stringify({ 
      error: 'Internal server error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});