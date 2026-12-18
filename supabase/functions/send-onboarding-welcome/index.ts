import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3.23.8';
import { sendOnboardingEmails } from '../_shared/onboardingEmails.ts';
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 const token=req.headers.get('Authorization')?.replace(/^Bearer\s+/i,'');
 if(!token)return json({error:'Sign in required'},401);
 const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
 const {data:{user},error}=await admin.auth.getUser(token);
 if(error||!user)return json({error:'Sign in required'},401);
 const parsed=z.object({}).strict().safeParse(await req.json().catch(()=>null));
 if(!parsed.success)return json({error:'No recipient or message may be supplied'},400);
 try{return json(await sendOnboardingEmails(admin,user.id));}
 catch{return json({error:'The welcome is queued for the next scheduled check'},500);}
});
