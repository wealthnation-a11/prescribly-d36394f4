import {describe,it,expect} from 'vitest';
import {localDate,sleepHours,sleepQualityName} from './sleep';
describe('sleep logging',()=>{
 it('calculates a night across midnight',()=>expect(sleepHours('22:00','06:00')).toBe(8));
 it('calculates daytime sleep and minutes',()=>expect(sleepHours('01:30','08:45')).toBe(7.25));
 it('does not treat equal or empty times as a full day asleep',()=>{expect(sleepHours('06:00','06:00')).toBe(0);expect(sleepHours('','06:00')).toBe(0);});
 it('uses the patient’s calendar day',()=>expect(localDate(new Date(2026,11,17,0,30))).toBe('2026-12-17'));
 it('keeps all five quality positions distinct',()=>expect([1,2,3,4,5].map(sleepQualityName)).toEqual(['poor','fair','okay','good','excellent']));
});
