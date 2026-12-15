import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Validation schemas
const medicationSchema = z.object({
  name: z.string().min(1).max(200, "Medication name too long"),
  dosage: z.string().min(1).max(100, "Dosage too long"),
  frequency: z.string().max(100).optional(),
  duration: z.string().max(50).optional(),
  instructions: z.string().max(500).optional()
});

const doctorActionSchema = z.object({
  medications: z.array(medicationSchema).max(10, "Too many medications").optional(),
  diagnosis: z.string().max(500).optional(),
  instructions: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
  reason: z.string().max(1000).optional()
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

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: 'No authorization header' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user from token
    const token = authHeader.replace('Bearer ', '');
    const { data: { user }, error: authError } = await supabase.auth.getUser(token);
    
    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Verify the caller is an approved doctor using the server-side check,
    // not the client-editable profile field.
    const { data: approvedDoctor, error: approvedError } = await supabase
      .rpc('is_approved_doctor', { _user_id: user.id });

    if (approvedError || !approvedDoctor) {
      return new Response(
        JSON.stringify({ error: 'Access denied. Approved doctor status required.' }),
        { status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const url = new URL(req.url);
    const pathParts = url.pathname.split('/');
    const sessionId = pathParts[pathParts.length - 2];
    const action = pathParts[pathParts.length - 1];

    // Validate action
    if (!['approve', 'modify', 'reject'].includes(action)) {
      return new Response(
        JSON.stringify({ error: 'Invalid action. Must be approve, modify, or reject' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate session ID
    const sessionIdSchema = z.string().uuid();
    const sessionValidation = sessionIdSchema.safeParse(sessionId);
    if (!sessionValidation.success) {
      return new Response(
        JSON.stringify({ error: 'Invalid session ID format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();

    // Validate request body
    const validation = doctorActionSchema.safeParse(body);
    if (!validation.success) {
      return new Response(
        JSON.stringify({ 
          error: 'Validation failed', 
          details: validation.error.issues.map(i => ({ path: i.path.join('.'), message: i.message }))
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { medications, diagnosis, instructions, notes, reason } = validation.data;

    const { data: targetSession, error: targetSessionError } = await supabase
      .from('diagnosis_sessions_v2')
      .select('*')
      .eq('id', sessionId)
      .maybeSingle();
    if (targetSessionError || !targetSession) {
      return new Response(JSON.stringify({ error: 'Diagnosis session not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (targetSession.doctor_id && targetSession.doctor_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Diagnosis session is assigned to another doctor' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!['pending', 'completed'].includes(targetSession.status)) {
      return new Response(JSON.stringify({ error: 'Diagnosis session is not available for review' }), {
        status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const { data: sharesCare, error: careError } = await supabase.rpc('shares_care_relationship', {
      _a: user.id,
      _b: targetSession.user_id,
    });
    if (careError || !sharesCare) {
      return new Response(JSON.stringify({ error: 'Diagnosis session is not in your care' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    console.log(`Doctor ${user.id} performing ${action} on session ${sessionId}`);

    let updateData: any = {
      doctor_id: user.id,
      doctor_notes: notes || '',
      updated_at: new Date().toISOString()
    };

    let prescriptionData: any = null;

    switch (action) {
      case 'approve':
        updateData.doctor_review_status = 'approved';
        
        // Create prescription record
        prescriptionData = {
          doctor_id: user.id,
          medications: medications || [],
          diagnosis: diagnosis || '',
          instructions: instructions || '',
          status: 'active'
        };
        break;

      case 'modify':
        updateData.doctor_review_status = 'modified';
        updateData.suggested_drugs = medications || [];
        
        // Create modified prescription
        prescriptionData = {
          doctor_id: user.id,
          medications: medications || [],
          diagnosis: diagnosis || '',
          instructions: instructions || '',
          status: 'active'
        };
        break;

      case 'reject':
        updateData.doctor_review_status = 'rejected';
        updateData.doctor_notes = reason || notes || 'Rejected by doctor';
        break;

      default:
        return new Response(
          JSON.stringify({ error: 'Invalid action' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
    }

    // Update diagnosis session in v2 table
    const { error: updateError } = await supabase
      .from('diagnosis_sessions_v2')
      .update({
        status: action === 'approve' ? 'approved' : action === 'modify' ? 'modified' : 'rejected',
        updated_at: new Date().toISOString()
      })
      .eq('id', sessionId);

    if (updateError) {
      console.error('Error updating diagnosis session:', updateError);
      return new Response(
        JSON.stringify({ 
          success: false, 
          error: updateError.message 
        }),
        {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Get session details for notifications and audit
    const { data: session } = await supabase
      .from('diagnosis_sessions_v2')
      .select('user_id, symptoms, conditions')
      .eq('id', sessionId)
      .single();

    // Create prescription if approved or modified
    if (prescriptionData && (action === 'approve' || action === 'modify')) {
      if (session) {
        prescriptionData.patient_id = session.user_id;
        prescriptionData.diagnosis_id = sessionId;
        
        const { error: prescriptionError } = await supabase
          .from('prescriptions_v2')
          .insert(prescriptionData);

        if (prescriptionError) {
          console.error('Error creating prescription:', prescriptionError);
          // Continue anyway, session was updated
        }
      }
    }

    // Create audit log
    try {
      await supabase.functions.invoke('create-audit-log', {
        body: {
          diagnosis_id: sessionId,
          actor_id: user.id,
          action: `diagnosis_${action}`,
          details: {
            action,
            medications: medications || [],
            diagnosis: diagnosis || '',
            instructions: instructions || '',
            notes: notes || '',
            reason: reason || ''
          }
        }
      });
    } catch (auditError) {
      console.error('Error creating audit log:', auditError);
      // Don't fail the main operation
    }

    // Create notification for patient
    if (session) {
      try {
        const notificationData = {
          user_id: session.user_id,
          type: 'diagnosis_update',
          title: `Diagnosis ${action === 'approve' ? 'Approved' : action === 'modify' ? 'Modified' : 'Rejected'}`,
          message: getNotificationMessage(action, diagnosis || '', notes || ''),
          data: {
            diagnosis_session_id: sessionId,
            action,
            doctor_id: user.id
          },
          diagnosis_session_id: sessionId
        };

        await supabase.functions.invoke('create-notification', {
          body: notificationData
        });
      } catch (notificationError) {
        console.error('Error creating notification:', notificationError);
        // Don't fail the main operation
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        action: action,
        session_id: sessionId,
        message: `Diagnosis session ${action}d successfully`
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in doctor-actions:', error);
    return new Response(
      JSON.stringify({ 
        success: false, 
        error: error instanceof Error ? error.message : 'Internal server error'
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  }
});

// Helper function to generate notification messages
function getNotificationMessage(action: string, diagnosis: string, notes: string): string {
  switch (action) {
    case 'approve':
      return `Your diagnosis has been approved by a doctor. ${diagnosis ? `Diagnosis: ${diagnosis}` : ''} ${notes ? `Notes: ${notes}` : ''}`.trim();
    case 'modify':
      return `Your diagnosis has been reviewed and modified by a doctor. ${diagnosis ? `Updated diagnosis: ${diagnosis}` : ''} ${notes ? `Notes: ${notes}` : ''}`.trim();
    case 'reject':
      return `Your diagnosis submission has been reviewed. ${notes ? `Doctor's notes: ${notes}` : 'Please consult with a healthcare provider for further evaluation.'}`;
    default:
      return 'Your diagnosis has been reviewed by a doctor.';
  }
}