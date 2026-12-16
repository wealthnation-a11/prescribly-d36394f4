import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3'
import { z } from 'https://deno.land/x/zod@v3.22.4/mod.ts'
import { listedPrice, needsRate, subscriptionPeriod } from '../_shared/pricing.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const verifySchema = z.object({
  // Accepted for older app versions; the lookup never uses it.
  transaction_id: z.union([z.string(), z.number()]).optional(),
  tx_ref: z.string().min(1).max(160),
})

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const anonClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authHeader } } }
    )
    const { data: { user }, error: authError } = await anonClient.auth.getUser()
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body = await req.json()
    const validation = verifySchema.safeParse(body)
    if (!validation.success) {
      return new Response(JSON.stringify({ error: 'Invalid input', details: validation.error.errors }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Only payment references issued to this account are ever looked up.
    const { tx_ref } = validation.data
    const ownRef = new RegExp(`^flw-[a-z_]+-${user.id}-\\d{10,16}$`)
    if (!ownRef.test(tx_ref)) {
      return new Response(JSON.stringify({ status: false, message: 'Payment could not be confirmed' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const flutterwaveSecret = Deno.env.get('FLUTTERWAVE_SECRET_KEY')
    if (!flutterwaveSecret) {
      throw new Error('Payment provider not configured')
    }


    const response = await fetch(`https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(tx_ref)}`, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${flutterwaveSecret}`,
      },
    })

    const data = await response.json()
    console.log('Flutterwave verify response:', data.status, data.data?.status)

    if (data.status !== 'success' || data.data?.status !== 'successful') {
      return new Response(JSON.stringify({
        status: false,
        message: 'Payment not successful',
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 400,
      })
    }

    const txData = data.data
    const meta = txData.meta || {}
    const type = meta.type || 'subscription'
    const plan = meta.plan || 'monthly'
    const appointmentId = meta.appointment_id
    const consultationSessionId = meta.consultation_session_id || null
    const directDoctorId = meta.doctor_id || null

    // Every client-initiated payment must be tied to the account that started it.
    if (typeof meta.user_id !== 'string' || meta.user_id !== user.id) {
      return new Response(JSON.stringify({ status: false, message: 'Payment belongs to another account' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403,
      })
    }
    if (tx_ref !== txData.tx_ref) {
      return new Response(JSON.stringify({ status: false, message: 'Payment reference does not match' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403,
      })
    }

    // Server-side price check: the settled amount must match the listed price
    // in a currency the server can price. There is no fallback rate.
    if (type !== 'subscription' && type !== 'consultation') {
      return new Response(JSON.stringify({ status: false, message: 'Payment could not be confirmed' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400,
      })
    }
    const paidCurrency = String(txData.currency || '')
    let rate: number | null = null
    if (needsRate(type, paidCurrency)) {
      const { data: rateRow } = await supabase
        .from('exchange_rates')
        .select('rate')
        .eq('target_currency', paidCurrency)
        .eq('base_currency', 'USD')
        .maybeSingle()
      rate = rateRow?.rate && rateRow.rate > 0 ? Number(rateRow.rate) : null
    }
    const expected = listedPrice(type, plan, paidCurrency, rate)
    if (expected === null || Number(txData.amount) + 1e-9 < expected) {
      return new Response(JSON.stringify({ status: false, message: 'Payment amount does not match the listed price' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400,
      })
    }

    // Idempotency: if this transaction was already recorded, just return success
    const { data: existing } = await supabase
      .from('consultation_payments').select('id').eq('payment_reference', txData.tx_ref).maybeSingle()
    const alreadyRecorded = !!existing

    if (alreadyRecorded) {
      // skip writes
    } else if (type === 'consultation' && !consultationSessionId && !appointmentId && directDoctorId) {
      const { error: cpError } = await supabase.from('consultation_payments').insert({
        patient_id: user.id,
        doctor_id: directDoctorId,
        amount: txData.amount,
        currency: txData.currency,
        payment_reference: txData.tx_ref,
        status: 'completed',
        payment_method: 'flutterwave',
      })
      if (cpError) console.error('Direct consultation payment insert error:', cpError)
    } else if (type === 'subscription') {
      // The period runs from the day the provider recorded the payment, so
      // confirming the same payment again can never add time.
      const paidAt = new Date(txData.created_at)
      if (Number.isNaN(paidAt.getTime())) {
        return new Response(JSON.stringify({ status: false, message: 'Payment could not be confirmed' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400,
        })
      }
      const { startsAt, expiresAt } = subscriptionPeriod(plan, paidAt)
      if (expiresAt.getTime() <= Date.now()) {
        return new Response(JSON.stringify({ status: false, message: 'This payment has already been used' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400,
        })
      }

      const { data: current } = await supabase
        .from('subscriptions')
        .select('payment_reference, expires_at, status')
        .eq('user_id', user.id)
        .maybeSingle()
      const alreadyApplied = current?.payment_reference === txData.tx_ref
      const wouldShorten = current?.status === 'active' && current?.expires_at
        && new Date(current.expires_at).getTime() >= expiresAt.getTime()

      if (!alreadyApplied && !wouldShorten) {
        const { error: subError } = await supabase
          .from('subscriptions')
          .upsert({
            user_id: user.id,
            plan,
            status: 'active',
            starts_at: startsAt.toISOString(),
            expires_at: expiresAt.toISOString(),
            payment_reference: txData.tx_ref,
            amount: txData.amount,
            currency: txData.currency,
          }, { onConflict: 'user_id' })

        if (subError) {
          console.error('Subscription upsert error:', subError.message)
          throw new Error('Subscription could not be activated')
        }
      }
    } else if (type === 'consultation' && consultationSessionId) {
      // New consultation flow: settle the consultation session
      const { data: session } = await supabase
        .from('consultation_sessions')
        .select('id, doctor_id, patient_id')
        .eq('id', consultationSessionId)
        .maybeSingle()

      if (session && session.patient_id === user.id) {
        const { error: csError } = await supabase
          .from('consultation_sessions')
          .update({
            status: 'paid',
            payment_reference: txData.tx_ref,
          })
          .eq('id', consultationSessionId)
        if (csError) console.error('Consultation session update error:', csError)

        if (session.doctor_id) {
          const { error: cpError } = await supabase
            .from('consultation_payments')
            .insert({
              patient_id: user.id,
              doctor_id: session.doctor_id,
              amount: txData.amount,
              currency: txData.currency,
              payment_reference: txData.tx_ref,
              status: 'completed',
              payment_method: 'flutterwave',
            })
          if (cpError) console.error('Consultation payment insert error:', cpError)
        }
      }
    } else if (type === 'consultation' && appointmentId) {
      // Confirm ownership again before writing payment or changing appointment status.
      const { data: appointment, error: appointmentError } = await supabase
        .from('appointments')
        .select('id, patient_id, doctor_id')
        .eq('id', appointmentId)
        .eq('patient_id', user.id)
        .maybeSingle()

      if (appointmentError || !appointment) {
        return new Response(JSON.stringify({ status: false, message: 'Appointment not found for this account' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403,
        })
      }

      {
        const { error: cpError } = await supabase
          .from('consultation_payments')
          .insert({
            patient_id: user.id,
            doctor_id: appointment.doctor_id,
            appointment_id: appointmentId,
            amount: txData.amount,
            currency: txData.currency,
            payment_reference: txData.tx_ref,
            status: 'completed',
            payment_method: 'flutterwave',
          })

        if (cpError) console.error('Consultation payment insert error:', cpError)

        // Update appointment payment status
        await supabase
          .from('appointments')
          .update({
            payment_status: 'paid',
            payment_reference: txData.tx_ref,
            payment_amount: txData.amount,
          })
          .eq('id', appointmentId)
      }
    }

    return new Response(JSON.stringify({
      status: true,
      data: {
        type,
        plan,
        amount: txData.amount,
        currency: txData.currency,
        consultation_session_id: consultationSessionId,
        appointment_id: appointmentId || null,
      },
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 200,
    })
  } catch (error) {
    console.error('Flutterwave verify error:', error)
    return new Response(JSON.stringify({
      status: false,
      message: error instanceof Error ? error.message : 'Unexpected error',
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 500,
    })
  }
})
