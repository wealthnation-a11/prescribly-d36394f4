export const LANGUAGE_NAMES = { en:'English', pcm:'Nigerian Pidgin', ha:'Hausa', yo:'Yorùbá', ig:'Igbo' } as const;
export function dailyDoses(frequency: string): number | null {
 const f=frequency.toLowerCase().trim();
 if (/\b(as needed|prn|when needed|weekly)\b/.test(f)) return null;
 const hours=f.match(/every\s+(\d+)\s*(?:hours?|hrs?)\b/); if(hours) return 24%Number(hours[1])===0 ? 24/Number(hours[1]) : null;
 const map: [RegExp,number][]=[[/\b(once|one time|daily|od)\b/,1],[/\b(twice|two times|bid)\b/,2],[/\b(three times|thrice|tid)\b/,3],[/\b(four times|qid)\b/,4]];
 const count=f.match(/\b([1-4])\s*(?:x|times?)\s*(?:daily|a day|per day)\b/); if(count)return Number(count[1]);
 for(const [pattern,n] of map.reverse()) if(pattern.test(f)) return n;
 return null;
}
export function courseDays(duration: string): number | null {
 const m=duration.toLowerCase().match(/^\s*(\d+)\s*(day|week)s?\s*$/); if(!m)return null;
 const days=Number(m[1])*(m[2]==='week'?7:1);return days>=1&&days<=365?days:null;
}
export function validateTimes(times:string[],frequency:string) {
 const expected=dailyDoses(frequency);
 return expected!==null&&times.length===expected&&new Set(times).size===times.length&&times.every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t));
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
