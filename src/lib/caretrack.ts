export { dailyDoses, courseDays, validateTimes, localInstant, LANGUAGE_NAMES } from '../../supabase/functions/_shared/careRules';
export interface Dose { id: string; plan_id: string; scheduled_at: string; status: string; taken_at?: string; snoozed_until?: string; }
export function doseState(dose: Dose, now = new Date(), onTimeMinutes=30) {
 if(dose.status!=='pending')return dose.status;
 const due=Date.parse(dose.scheduled_at);
 if(due>now.getTime())return 'upcoming';
 // A snoozed dose is neither due nor missed until its snooze runs out.
 if(dose.snoozed_until&&Date.parse(dose.snoozed_until)>now.getTime())return 'snoozed';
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

/** Plain wording for each dose state, so taken, late, snoozed and missed never look alike. */
export const DOSE_LABELS: Record<string,string> = { taken_on_time:'Taken on time', taken_late:'Taken late', snoozed:'Snoozed', missed:'Missed', skipped:'Skipped', due:'Due now', upcoming:'Upcoming' };
export interface DoseBreakdown { onTime:number; late:number; snoozed:number; missed:number; skipped:number; due:number; upcoming:number; }
/** How many doses are in each state right now. */
export function doseBreakdown(doses: Dose[], now = new Date(), onTimeMinutes=30): DoseBreakdown {
 const out={onTime:0,late:0,snoozed:0,missed:0,skipped:0,due:0,upcoming:0};
 const key:Record<string,keyof DoseBreakdown>={taken_on_time:'onTime',taken_late:'late',snoozed:'snoozed',missed:'missed',skipped:'skipped',due:'due',upcoming:'upcoming'};
 for(const d of doses){const k=key[doseState(d,now,onTimeMinutes)];if(k)out[k]++;}
 return out;
}
export interface CoursePlan { medicine:string; times:string[]; start_date:string; course_days:number; status:string; }
export interface ScheduleConflict { medicine:string; time:string|null; sameMedicine:boolean; }
const dayNumber=(date:string)=>Math.floor(Date.parse(date+'T00:00:00Z')/86400000);
/**
 * Checks a new course against the courses already being tracked, before it starts:
 * the same medicine tracked twice (a double-dose risk), and other medicines due at
 * exactly the same time on overlapping days. It only warns; the doctor decides.
 */
export function scheduleConflicts(next:{medicine:string;times:string[];start_date:string;course_days:number}, plans:CoursePlan[]): ScheduleConflict[] {
 const start=dayNumber(next.start_date),end=start+next.course_days-1,name=next.medicine.trim().toLowerCase(),out:ScheduleConflict[]=[];
 if(!Number.isFinite(start))return out;
 for(const plan of plans){
  if(plan.status==='completed')continue;
  const from=dayNumber(plan.start_date),to=from+plan.course_days-1;
  if(!Number.isFinite(from)||from>end||to<start)continue;
  if(plan.medicine.trim().toLowerCase()===name){out.push({medicine:plan.medicine,time:null,sameMedicine:true});continue;}
  for(const time of next.times)if(time&&plan.times?.includes(time))out.push({medicine:plan.medicine,time,sameMedicine:false});
 }
 return out;
}
