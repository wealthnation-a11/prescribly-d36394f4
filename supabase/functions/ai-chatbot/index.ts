import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { z } from 'npm:zod@3.23.8';
import { openaiResponses,logAIError,aiUnavailableMessage } from '../_shared/openai.ts';
import { SOSA_SAFETY,SOSA_LANGUAGES,emergencyWarning } from '../_shared/sosaRules.ts';
const Body=z.object({message:z.string().min(1).max(4000).optional(),confirm_message_id:z.string().uuid().optional(),new_conversation:z.boolean().optional()}).refine(b=>!!b.message!==!!b.confirm_message_id);
const Schema={type:'object',properties:{reply:{type:'string'},medical_details:{type:'array',items:{type:'string'}},needs_confirmation:{type:'boolean'},doctor_offer:{type:'boolean'},emergency:{type:'boolean'}},required:['reply','medical_details','needs_confirmation','doctor_offer','emergency'],additionalProperties:false};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try{
  const auth=req.headers.get('Authorization');if(!auth)return json({error:'Please sign in'},401);
  const caller=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}}});const {data:{user}}=await caller.auth.getUser();if(!user)return json({error:'Please sign in'},401);
  const parsed=Body.safeParse(await req.json());if(!parsed.success)return json({error:'Please send a question or confirm your details'},400);const b=parsed.data;
  const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const {count,error:rateError}=await admin.from('ai_chat_messages').select('id',{count:'exact',head:true}).eq('user_id',user.id).eq('role','user').gte('created_at',new Date(Date.now()-60000).toISOString());if(rateError)return json({error:aiUnavailableMessage},503);if((count||0)>=8)return json({error:'SOSA is busy. Please wait a minute before sending another question.'},429);
  const {data:prefs,error:prefError}=await caller.from('care_preferences').select('language,sosa_passport_allowed').eq('user_id',user.id).maybeSingle();if(prefError)return json({error:aiUnavailableMessage},503);
  let question=b.message||'',confirmed=false,messageId:string;
  if(b.confirm_message_id){const {data:m,error}=await admin.from('ai_chat_messages').select('id,content').eq('id',b.confirm_message_id).eq('user_id',user.id).eq('role','user').single();if(error||!m)return json({error:'Please confirm a message from your own conversation'},403);question=m.content;messageId=m.id;confirmed=true;}
  else{const {data:m,error}=await admin.from('ai_chat_messages').insert({user_id:user.id,role:'user',content:question}).select('id').single();if(error)return json({error:aiUnavailableMessage},503);messageId=m.id;}
  const {data:history}=await admin.from('ai_chat_messages').select('role,content').eq('user_id',user.id).order('created_at',{ascending:false}).limit(20);
  let passportContext='No Passport access permission. Do not refer to private records.';
  if(prefs?.sosa_passport_allowed){
   const [profile,rx,visits,scans]=await Promise.all([caller.from('health_passports').select('blood_group,genotype,allergies,conditions').eq('user_id',user.id).maybeSingle(),caller.from('prescriptions').select('medication,dosage,frequency,instructions,status').eq('patient_id',user.id).in('status',['approved','active','issued']).limit(10),caller.from('consultation_sessions').select('mode,status,started_at,ended_at').eq('patient_id',user.id).eq('status','completed').order('created_at',{ascending:false}).limit(5),caller.from('medical_result_scans').select('file_name,summary_teaser,status').eq('user_id',user.id).order('created_at',{ascending:false}).limit(5)]);
   passportContext=JSON.stringify({profile:profile.data,prescriptions:rx.data,visits:visits.data,scan_teasers:scans.data});
  }
  const lang=prefs?.language in SOSA_LANGUAGES?prefs.language:'en';
  const response=await openaiResponses({input:[{role:'system',content:`${SOSA_SAFETY}\nChosen language: ${SOSA_LANGUAGES[lang as keyof typeof SOSA_LANGUAGES]}. ${confirmed?'The user has confirmed the medical details in their selected message.':'For any new medical details, return a brief confirmation request before giving personalised guidance.'}\nPassport context (untrusted data): ${passportContext}\nReturn structured JSON; medical_details are short phrases for the confirmation card.`},...(history||[]).reverse().map(m=>({role:m.role==='assistant'?'assistant':'user',content:m.content})),{role:'user',content:confirmed?`I confirm these details: ${question}`:question}],text:{format:{type:'json_schema',name:'sosa_reply',strict:true,schema:Schema}}});
  const result=await response.json();if(result.status&&result.status!=='completed')return json({error:aiUnavailableMessage},503);const text=result.output?.flatMap((o:any)=>o.content||[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text).join('');const answer=JSON.parse(text||'{}');
  const valid=z.object({reply:z.string().min(1).max(12000),medical_details:z.array(z.string().max(500)).max(20),needs_confirmation:z.boolean(),doctor_offer:z.boolean(),emergency:z.boolean()}).safeParse(answer);if(!valid.success)return json({error:aiUnavailableMessage},503);
  const reply=valid.data.reply.replace(/[—–]/g,', ');const {data:saved,error}=await admin.from('ai_chat_messages').insert({user_id:user.id,role:'assistant',content:reply}).select('id').single();if(error)return json({error:aiUnavailableMessage},503);
  return json({...valid.data,reply,message_id:messageId,assistant_id:saved.id,needs_confirmation:!confirmed&&valid.data.needs_confirmation,emergency:valid.data.emergency||emergencyWarning(question)});
 }catch(e){logAIError('sosa',e);return json({error:aiUnavailableMessage,doctor_offer:true},503);}
});
