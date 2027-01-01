export { dailyDoses, courseDays, validateTimes, localInstant, LANGUAGE_NAMES } from '../../supabase/functions/_shared/careRules';
export interface Dose { id: string; plan_id: string; scheduled_at: string; status: string; taken_at?: string; snoozed_until?: string; }
export function doseState(dose: Dose, now = new Date(), onTimeMinutes=30) {
 if(dose.status!=='pending')return dose.status;
 const due=Date.parse(dose.scheduled_at);
 if(due>now.getTime())return 'upcoming';
 return now.getTime()>due+onTimeMinutes*60000?'missed':'due';
}
export function adherence(doses: Dose[]) { return { taken:doses.filter(d=>['taken_on_time','taken_late'].includes(d.status)).length, total:doses.length, onTime:doses.filter(d=>d.status==='taken_on_time').length }; }
export function streakDays(doses: Dose[], zone: string, now = new Date(), excludedDates: string[] = []) {
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
 const day=(d:Date)=>{const p=Object.fromEntries(fmt.formatToParts(d).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;};
 const today=day(now),groups=new Map<string,Dose[]>();
 for(const d of doses){const key=day(new Date(d.scheduled_at));if(key>today)continue;groups.set(key,[...(groups.get(key)||[]),d]);}
 let n=0;let cursor=new Date(today+'T12:00:00Z');
 for(let i=0;i<366;i++){
  const key=cursor.toISOString().slice(0,10),batch=groups.get(key);
  if(excludedDates.includes(key)){cursor=new Date(cursor.getTime()-86400000);continue;}
  if(key===today&&batch?.some(d=>d.status==='pending')){cursor=new Date(cursor.getTime()-86400000);continue;}
  if(!batch?.length||!batch.every(d=>d.status==='taken_on_time'))break;
  n++;cursor=new Date(cursor.getTime()-86400000);
 }
 return n;
}
