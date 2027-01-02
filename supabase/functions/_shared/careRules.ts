export const LANGUAGE_NAMES = { en:'English', pcm:'Nigerian Pidgin', ha:'Hausa', yo:'Yorùbá', ig:'Igbo' } as const;
export function dailyDoses(frequency: string): number | null {
 const f=frequency.toLowerCase().trim();
 if (/\b(as needed|prn|when needed|weekly)\b/.test(f)) return null;
 const hours=f.match(/^every\s+(\d+)\s*(?:hours?|hrs?)$/); if(hours) return Number(hours[1])>=6&&24%Number(hours[1])===0 ? 24/Number(hours[1]) : null;
 const counts:Record<string,number>={'once daily':1,'once a day':1,'once per day':1,'daily':1,'od':1,'once at night':1,'twice daily':2,'twice a day':2,'twice per day':2,'bid':2,'three times daily':3,'three times a day':3,'thrice daily':3,'tid':3,'four times daily':4,'four times a day':4,'qid':4};
 if(f in counts)return counts[f];
 const count=f.match(/^([1-4])\s*(?:x|times?)\s*(?:daily|a day|per day)$/); if(count)return Number(count[1]);
 return null;
}
export function courseDays(duration: string): number | null {
 const m=duration.toLowerCase().match(/^\s*(\d+)\s*(day|week)s?\s*$/); if(!m)return null;
 const days=Number(m[1])*(m[2]==='week'?7:1);return days>=1&&days<=365?days:null;
}
export function validateTimes(times:string[],frequency:string) {
 const expected=dailyDoses(frequency);
 const valid=expected!==null&&times.length===expected&&new Set(times).size===times.length&&times.every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t));
 if(!valid)return false;
 const interval=frequency.toLowerCase().match(/^every\s+(\d+)\s*(?:hours?|hrs?)$/);
 if(!interval)return true;
 const minutes=times.map(t=>Number(t.slice(0,2))*60+Number(t.slice(3))).sort((a,b)=>a-b);
 return minutes.every((n,i)=>((minutes[(i+1)%minutes.length]-n+1440)%1440||1440)===Number(interval[1])*60);
}
/** Convert an explicitly chosen local clock time, reject DST gaps rather than inventing a time. */
export function localInstant(day:string,time:string,zone:string):string {
 const target=Date.parse(`${day}T${time}:00Z`); let ms=target;
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
 for(let i=0;i<3;i++) {const p=Object.fromEntries(fmt.formatToParts(ms).map(x=>[x.type,x.value]));const observed=Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);ms+=target-observed;}
 const p=Object.fromEntries(fmt.formatToParts(ms).map(x=>[x.type,x.value]));
 if(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`!==`${day}T${time}`)throw new Error('This time does not exist in your timezone. Choose another time.');
 return new Date(ms).toISOString();
}
