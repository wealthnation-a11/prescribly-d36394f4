import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { buildPhase3Email } from './phase3EmailCopy.ts';
type Email = {id:string;lease_token:string;email:string;first_name:string;kind:string;payload:Record<string,unknown>};
export async function runPhase3(admin: SupabaseClient) {
  let prepared = 0;
  for (let offset=0; ;offset+=200) {
    const {data,error} = await admin.rpc('materialize_local_pushes',{p_offset:offset,p_limit:200});
    if (error) throw error;
    const count = Number(data || 0); prepared += count;
    if (count < 200) break;
  }
  const apiKey = Deno.env.get('LOVABLE_API_KEY'), connectionKey = Deno.env.get('RESEND_API_KEY');
  if (!apiKey || !connectionKey) return {prepared,sent:0,failed:0,mailConfigured:false};
  const {data,error} = await admin.rpc('claim_phase3_emails',{p_limit:30});
  if (error) throw error;
  let sent=0,failed=0;
  for (const row of (data || []) as Email[]) {
    try {
      // Recheck after claiming; payment or result readiness can change between runs.
      const eligible = await admin.rpc('phase3_email_eligible',{p_id:row.id});
      if (eligible.error || !eligible.data) continue;
      const mail = buildPhase3Email(row.kind,row.first_name,row.payload);
      const response = await fetch('https://connector-gateway.lovable.dev/resend/emails',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${apiKey}`,'X-Connection-Api-Key':connectionKey,'Idempotency-Key':`phase3-${row.id}`},
        body:JSON.stringify({from:'Bonaventure Joshua Augustine <no-reply@prescriblycare.com>',to:[row.email],reply_to:'support@prescriblycare.com',...mail}),
      });
      if (!response.ok) {failed++;await response.body?.cancel();continue;}
      await response.body?.cancel();
      const acknowledged = await admin.rpc('ack_phase3_email',{p_id:row.id,p_lease:row.lease_token});
      if (acknowledged.error || !acknowledged.data) failed++; else sent++;
    } catch {failed++;}
  }
  return {prepared,sent,failed,mailConfigured:true};
}
