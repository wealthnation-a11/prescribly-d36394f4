import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { z } from 'npm:zod@3.23.8'

const PRICE = 4500
const Body = z.discriminatedUnion('action', [
  z.object({ action: z.literal('init'), scan_id: z.string().uuid() }),
  z.object({
    action: z.literal('verify'), scan_id: z.string().uuid(),
    tx_ref: z.string().max(120).optional(),
    // Accepted for older app versions; the lookup never uses it.
    transaction_id: z.union([z.string(), z.number()]).optional(),
  }),
])
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  try {
    const auth = req.headers.get('Authorization')
    if (!auth) return json({ error: 'Unauthorized' }, 401)
    const url = Deno.env.get('SUPABASE_URL')!
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } })
    const { data: { user } } = await userClient.auth.getUser()
    if (!user) return json({ error: 'Unauthorized' }, 401)

    const parsed = Body.safeParse(await req.json())
    if (!parsed.success) return json({ error: 'Invalid input' }, 400)
    const body = parsed.data
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const { data: scan } = await admin.from('medical_result_scans').select('id,user_id,status,payment_reference').eq('id', body.scan_id).maybeSingle()
    if (!scan || scan.user_id !== user.id) return json({ error: 'Not found' }, 404)
    if (scan.status === 'paid') return json({ status: 'paid' })
    if (scan.status !== 'unpaid') return json({ error: 'This result is not ready for payment' }, 400)

    const secret = Deno.env.get('FLUTTERWAVE_SECRET_KEY')
    if (!secret) return json({ error: 'Payment provider not configured' }, 500)

    if (body.action === 'init') {
      // Payment return destinations are restricted to the app's own origins.
      const ALLOWED_ORIGINS = [
        'https://prescriblycare.lovable.app',
        'https://id-preview--392fc4b1-ef74-4478-87d5-4180c904cddf.lovable.app',
        'http://localhost:8080', 'https://localhost:8080', 'capacitor://localhost',
      ]
      const o = (req.headers.get('origin') || '').replace(/\/$/, '')
      const origin = ALLOWED_ORIGINS.includes(o) ? o : ALLOWED_ORIGINS[0]
      const tx_ref = `flw-scan-${scan.id}-${Date.now()}`
      const r = await fetch('https://api.flutterwave.com/v3/payments', {
        method: 'POST',
        headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tx_ref, amount: PRICE, currency: 'NGN',
          payment_options: 'card,account,ussd,banktransfer',
          redirect_url: `${origin}/scan-results/${scan.id}`,
          customer: { email: user.email, name: user.user_metadata?.first_name || user.email },
          customizations: { title: 'PrescriblyCare Lab Result Interpretation', logo: 'https://prescriblycare.lovable.app/__l5e/assets-v1/abc4acb3-95f1-46d4-a47a-859a56b565e2/prescriblycare-header-logo.png' },
          meta: { user_id: user.id, type: 'scan', scan_id: scan.id },
        }),
      })
      const d = await r.json()
      if (d.status !== 'success') return json({ error: d.message || 'Could not start payment' }, 400)
      // Remember the reference this scan is waiting on, so confirmation never depends on caller input.
      await admin.from('medical_result_scans').update({ payment_reference: tx_ref }).eq('id', scan.id)
      return json({ link: d.data.link, tx_ref })
    }

    // Only references issued for this caller's own scan are ever looked up.
    const ownRef = new RegExp(`^flw-scan-${scan.id}-\\d{10,16}$`)
    const ref = body.tx_ref && ownRef.test(body.tx_ref) ? body.tx_ref
      : scan.payment_reference && ownRef.test(scan.payment_reference) ? scan.payment_reference : null
    if (!ref) return json({ error: 'Payment could not be confirmed' }, 400)
    const r = await fetch(`https://api.flutterwave.com/v3/transactions/verify_by_reference?tx_ref=${encodeURIComponent(ref)}`, {
      headers: { Authorization: `Bearer ${secret}` },
    })
    const d = await r.json()
    const tx = d.data
    const ok = d.status === 'success' && ['successful', 'completed'].includes(tx?.status)
      && tx?.currency === 'NGN' && Number(tx?.amount) >= PRICE
      && tx?.tx_ref === ref && tx?.meta?.scan_id === scan.id && (!tx?.meta?.user_id || tx.meta.user_id === user.id)
    if (!ok) return json({ error: 'Payment could not be confirmed' }, 400)

    const { data: dup } = await admin.from('medical_result_scans').select('id').eq('payment_reference', tx.tx_ref).neq('id', scan.id).maybeSingle()
    if (dup) return json({ error: 'Payment already used' }, 400)

    await admin.from('medical_result_scans').update({
      status: 'paid', payment_reference: tx.tx_ref, paid_at: new Date().toISOString(), amount: Number(tx.amount),
    }).eq('id', scan.id)
    return json({ status: 'paid' })
  } catch (e) {
    console.error(e)
    return json({ error: 'Something went wrong' }, 500)
  }
})
