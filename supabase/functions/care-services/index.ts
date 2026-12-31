import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { z } from 'npm:zod@3.23.8';
import { courseDays, validateTimes, localInstant } from '../_shared/careRules.ts';
const Source=z.enum(['prescriptions','patient_prescriptions','prescriptions_v2']);
const Body=z.discriminatedUnion('action',[
 z.object({action:z.literal('passport'),patient_id:z.string().uuid().optional()}),
 z.object({action:z.literal('prescriptions')}),
 z.object({action:z.literal('start_course'),source:Source,prescription_id:z.string().uuid(),medication_index:z.number().int().min(0).max(30),times:z.array(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)).min(1).max(4),start_date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),timezone:z.string().min(1).max(100),reminders:z.boolean(),remind_again:z.boolean()}),
 z.object({action:z.literal('document_link'),record_id:z.string().uuid(),patient_id:z.string().uuid().optional()}),
 z.object({action:z.literal('register_document'),path:z.string().max(500),title:z.string().min(1).max(100),filename:z.string().min(1).max(150),mime:z.enum(['application/pdf','image/jpeg','image/png','image/webp']),size:z.number().int().min(1).max(10485760),category:z.enum(['lab','medical'])}),
]);
const json=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
async function check<T>(query:PromiseLike<{data:T,error:any}>) {const {data,error}=await query;if(error)throw new Error('Could not load your health records. Please try again.');return data;}
async function prescriptions(db:any,patient:string){
 const tables=[['prescriptions','id,doctor_id,medication,dosage,frequency,duration,instructions,status,created_at'],['patient_prescriptions','id,prescription_id,doctor_id,drug_name,dosage,frequency,duration,status,created_at'],['prescriptions_v2','id,doctor_id,medications,status,created_at']] as const;
 const batches=await Promise.all(tables.map(async([source,cols])=>({source,rows:await check<any[]>(db.from(source).select(cols).eq('patient_id',patient).order('created_at',{ascending:false}).order('id').limit(30))})));
 return batches.flatMap(({source,rows})=>(rows||[]).flatMap(r=>{
  if(!['approved','active','issued','confirmed'].includes(r.status||''))return [];
  const meds=source==='prescriptions_v2'?(Array.isArray(r.medications)?r.medications:[]):[r];
  return meds.map((m:any,index:number)=>({source,id:r.id,doctor_id:r.doctor_id,medication_index:index,medicine:m.medication||m.drug_name||m.name||m.drug||'',dosage:m.dosage||m.dose||'',frequency:m.frequency||'',duration:m.duration||'',instructions:m.instructions||'',created_at:r.created_at,parent_id:r.prescription_id||null}));
 })).filter(r=>r.medicine);
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try {
  const auth=req.headers.get('Authorization');if(!auth)return json({error:'Please sign in'},401);
  const caller=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}}});
  const {data:{user}}=await caller.auth.getUser();if(!user)return json({error:'Please sign in'},401);
  const input=Body.safeParse(await req.json());if(!input.success)return json({error:'Please check the details you entered'},400);
  const b=input.data,admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  if(b.action==='prescriptions')return json({prescriptions:await prescriptions(caller,user.id)});
  if(b.action==='start_course'){
   const rx=(await prescriptions(caller,user.id)).find(r=>r.source===b.source&&r.id===b.prescription_id&&r.medication_index===b.medication_index);
   if(!rx)return json({error:'Choose a doctor-issued, approved prescription'},403);
   const approved=await check<any>(admin.from('doctors').select('id').eq('user_id',rx.doctor_id).eq('verification_status','approved').maybeSingle());if(!approved)return json({error:'This prescription needs review by an approved doctor'},403);
   const days=courseDays(rx.duration);if(!days||!validateTimes(b.times,rx.frequency))return json({error:'Ask your doctor to clarify the frequency and course length before starting CareTrack'},422);
   const start=new Date(b.start_date+'T12:00:00Z');if(!Number.isFinite(start.getTime())||start.toISOString().slice(0,10)!==b.start_date)return json({error:'Choose a valid start date'},400);
   const now=new Date();const min=new Date(now.getTime()-86400000).toISOString().slice(0,10),max=new Date(now.getTime()+30*86400000).toISOString().slice(0,10);if(b.start_date<min||b.start_date>max)return json({error:'Choose today or a start date within the next 30 days'},400);
   try { new Intl.DateTimeFormat('en',{timeZone:b.timezone}); } catch{return json({error:'Choose a valid timezone'},400);}
   const scheduled:string[]=[];for(let day=0;day<days;day++){const date=new Date(start.getTime()+day*86400000).toISOString().slice(0,10);for(const time of b.times)scheduled.push(localInstant(date,time,b.timezone));}
   const {data:plan,error}=await admin.from('caretrack_plans').insert({user_id:user.id,doctor_id:rx.doctor_id,prescription_source:rx.source,prescription_id:rx.id,medication_index:rx.medication_index,medicine:rx.medicine,dosage:rx.dosage,frequency:rx.frequency,instructions:rx.instructions,course_days:days,start_date:b.start_date,times:b.times,timezone:b.timezone,reminders:b.reminders,remind_again:b.remind_again}).select('id').single();
   if(error)return json({error:'This course may already exist. Refresh CareTrack before trying again.'},409);
   const doses=await check<any[]>(admin.from('caretrack_doses').insert(scheduled.map(t=>({user_id:user.id,plan_id:plan.id,scheduled_at:t}))).select('id,scheduled_at'));
   if(b.reminders&&doses.length){const pushes=doses.filter(d=>new Date(d.scheduled_at)>now).flatMap(d=>[{user_id:user.id,tag:`caretrack:${d.id}`,fire_at:d.scheduled_at,title:'CareTrack dose reminder',body:'Your prescribed dose is due. Open CareTrack to review it.',url:'/caretrack',repeat_daily:false},...(b.remind_again?[{user_id:user.id,tag:`caretrack-repeat:${d.id}`,fire_at:new Date(Date.parse(d.scheduled_at)+900000).toISOString(),title:'CareTrack gentle reminder',body:'Please review your scheduled dose in CareTrack.',url:'/caretrack',repeat_daily:false}]:[])]);if(pushes.length)await check(admin.from('scheduled_push').upsert(pushes,{onConflict:'user_id,tag'}));}
   return json({plan_id:plan.id});
  }
  const patient=('patient_id' in b&&b.patient_id)||user.id;
  let sections=['prescriptions','labs','visits','measurements','documents'];let share:any=null;
  if(patient!==user.id){
   const doctor=await check<any>(admin.from('doctors').select('id').eq('user_id',user.id).eq('verification_status','approved').maybeSingle());if(!doctor)return json({error:'Passport access is not available'},403);
   const shares=await check<any[]>(admin.from('passport_shares').select('id,sections').eq('patient_id',patient).eq('doctor_id',user.id).is('revoked_at',null).gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false}).limit(30));
   if(!shares?.length)return json({error:'Ask your patient to share their Passport'},403);
   sections=[...new Set<string>(shares.flatMap(s=>s.sections))];share=shares;
  }
  if(b.action==='document_link'){
   const record=await check<any>(admin.from('patient_record_files').select('file_path,category').eq('id',b.record_id).eq('patient_id',patient).single());
   const category=record.category==='lab'?'labs':'documents';if(!sections.includes(category))return json({error:'This document was not shared'},403);
   if(share)await check(admin.from('passport_access_logs').insert({patient_id:patient,doctor_id:user.id,share_id:share.find((s:any)=>s.sections.includes(category)).id,sections:[category]}));
   const result=await check<any>(admin.storage.from('patient-records').createSignedUrl(record.file_path,300));return json({url:result.signedUrl});
  }
  if(b.action==='register_document'){
   if(!b.path.startsWith(`${user.id}/passport/`)||b.path.includes('..'))return json({error:'Invalid document path'},400);
   const {data:objects,error}=await admin.storage.from('patient-records').list(`${user.id}/passport`,{search:b.path.split('/').pop(),limit:10});if(error||!objects?.some(o=>o.name===b.path.split('/').pop()&&Number(o.metadata?.size)===b.size))return json({error:'Upload the document before saving it'},400);
   const record=await check<any>(admin.from('patient_record_files').insert({patient_id:user.id,uploaded_by:user.id,file_path:b.path,file_name:b.filename,title:b.title,file_size:b.size,mime_type:b.mime,category:b.category,verified:false}).select('id').single());return json(record);
  }
  const owner=patient===user.id;
  const rows=async(table:string,cols:string,field:string,sort='created_at')=>check<any[]>(admin.from(table).select(cols).eq(field,patient).order(sort,{ascending:false}).order('id').limit(30));
  const [profile,passport,rx,labs,scans,visits,documents,measurements]=await Promise.all([
   check<any>(admin.from('profiles').select('first_name,last_name,avatar_url').eq('user_id',patient).maybeSingle()),
   owner?check<any>(caller.from('health_passports').select('*').eq('user_id',patient).maybeSingle()):Promise.resolve(null),
   sections.includes('prescriptions')?prescriptions(admin,patient):[],
   sections.includes('labs')?rows('lab_orders','id,test_name,status,ordered_at,completed_at','patient_id'):[],
   sections.includes('labs')?rows('medical_result_scans','id,file_name,status,summary_teaser,created_at','user_id'):[],
   sections.includes('visits')?rows('consultation_sessions','id,doctor_id,status,created_at,started_at,ended_at,mode','patient_id'):[],
   sections.includes('documents')||sections.includes('labs')?rows('patient_record_files','id,title,file_name,category,created_at,verified','patient_id'):[],
   sections.includes('measurements')?rows('daily_health_logs','id,log_date,weight_kg,water_glasses,sleep_hours,exercise_minutes','user_id','log_date'):[],
  ]);
  if(share)for(const s of share)await check(admin.from('passport_access_logs').insert({patient_id:patient,doctor_id:user.id,share_id:s.id,sections:s.sections}));
  return json({profile,passport,prescriptions:rx,labs,scans,visits,documents:documents.filter(d=>sections.includes(d.category==='lab'?'labs':'documents')),measurements,sections,has_more_note:'Showing up to 30 recent records per category.'});
 }catch{return json({error:'Your health records could not load right now. Please try again shortly.'},503);}
});
