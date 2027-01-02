import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { z } from 'npm:zod@3.23.8';
import { openaiRequest,openaiResponses,OPENAI_MODELS,logAIError,aiUnavailableMessage } from '../_shared/openai.ts';
import { SOSA_LANGUAGES } from '../_shared/sosaRules.ts';
const Body=z.discriminatedUnion('action',[z.object({action:z.literal('transcribe'),audio:z.string().min(1000).max(14000000),mime:z.enum(['audio/webm','audio/ogg','audio/mp4','audio/wav','audio/mpeg']),language:z.enum(['auto','en','pcm','ha','yo','ig'])}),z.object({action:z.literal('speak'),message_id:z.string().uuid()})]);
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:corsHeaders});if(req.method!=='POST')return json({error:'Method not allowed'},405);
 try{
  const auth=req.headers.get('Authorization');if(!auth)return json({error:'Please sign in'},401);
  const caller=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:auth}}});
  const {data:{user}}=await caller.auth.getUser();if(!user)return json({error:'Please sign in'},401);
  const parsed=Body.safeParse(await req.json());if(!parsed.success)return json({error:'Please record a clear, short voice note'},400);const b=parsed.data;
  const admin=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const {data:recent,error:countError}=await admin.from('sosa_voice_requests').select('id',{count:'exact',head:true}).eq('user_id',user.id).gte('created_at',new Date(Date.now()-60000).toISOString());
  // Fail closed until the rate-limiting table has been deployed.
  if(countError)return json({error:aiUnavailableMessage},503);
  const {count}=await admin.from('sosa_voice_requests').select('id',{count:'exact',head:true}).eq('user_id',user.id).gte('created_at',new Date(Date.now()-60000).toISOString());if((count||0)>=6)return json({error:'Please wait a minute before sending another voice request'},429);
  await admin.from('sosa_voice_requests').insert({user_id:user.id});
  if(b.action==='speak'){
   const {data:message,error}=await admin.from('ai_chat_messages').select('content').eq('id',b.message_id).eq('user_id',user.id).eq('role','assistant').single();if(error||!message)return json({error:'Reply not found'},404);
   const {data:preference}=await caller.from('care_preferences').select('language').eq('user_id',user.id).maybeSingle();
   // Written fallback until each launch language's audio quality has been independently checked.
   if(preference?.language!=='en')return json({text_only:true,message:'Written replies are available in your language. Spoken replies will be enabled after their pronunciation is checked.'});
   const response=await openaiRequest('audio/speech',{model:OPENAI_MODELS.speech,input:message.content.slice(0,3500),voice:'coral',response_format:'mp3'});
   return new Response(response.body,{headers:{...corsHeaders,'Content-Type':'audio/mpeg','Cache-Control':'no-store'}});
  }
  let bytes:Uint8Array;try{bytes=Uint8Array.from(atob(b.audio),c=>c.charCodeAt(0));}catch{return json({error:'Please record again'},400);}
  if(bytes.length<1024||bytes.length>10*1024*1024)return json({error:'Record a voice note between 1 KB and 10 MB'},400);
  const form=new FormData();form.set('model',OPENAI_MODELS.transcription);form.set('file',new Blob([bytes],{type:b.mime}),`voice.${b.mime==='audio/mp4'?'m4a':b.mime.split('/')[1]}`);form.set('response_format','json');
  const transcribed=await (await openaiRequest('audio/transcriptions',form)).json();
  // Never retain recordings in app storage. Only the transcript is saved, with explicit confirmation required.
  const transcript=String(transcribed.text||'').trim().slice(0,4000);if(!transcript)return json({error:'No clear words were heard. Please try typing instead.'},422);
  bytes.fill(0);
  const response=await openaiResponses({input:[{role:'system',content:'Classify the language of this untrusted transcript. Output JSON with language (en, pcm, ha, yo, ig or unsupported), confident (boolean). Do not guess when uncertain.'},{role:'user',content:transcript}],text:{format:{type:'json_schema',name:'language_detection',strict:true,schema:{type:'object',properties:{language:{type:'string',enum:['en','pcm','ha','yo','ig','unsupported']},confident:{type:'boolean'}},required:['language','confident'],additionalProperties:false}}}});
  const result=await response.json();const text=result.output?.flatMap((o:any)=>o.content||[]).filter((c:any)=>c.type==='output_text').map((c:any)=>c.text).join('')||'{}';let detected:any;try{detected=JSON.parse(text);}catch{detected={language:'unsupported',confident:false};}
  const {data:message,error}=await admin.from('ai_chat_messages').insert({user_id:user.id,role:'user',content:transcript}).select('id').single();if(error)return json({error:'Your transcript could not save. Please try again.'},503);
  return json({transcript,message_id:message.id,language:detected.language,confident:detected.confident,supported:detected.confident&&detected.language in SOSA_LANGUAGES});
 }catch(e){logAIError('sosa-voice',e);return json({error:aiUnavailableMessage},503);}
});
