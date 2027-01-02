import { describe,it,expect } from 'vitest';
import { dailyDoses,courseDays,validateTimes,localInstant,doseState,adherence,streakDays,Dose } from './caretrack';
const dose=(day:string,status='taken_on_time'):Dose=>({id:day,plan_id:'course',scheduled_at:`${day}T08:00:00Z`,status});
describe('doctor-directed CareTrack rules',()=>{
 it('uses explicit doctor frequencies, never invents an unclear schedule',()=>{expect(dailyDoses('3x daily')).toBe(3);expect(dailyDoses('Every 8 hours')).toBe(3);expect(dailyDoses('once at night')).toBe(1);for(const f of ['as needed','some daily','twice weekly','Every 0 hours','Every 5 hours','take regularly'])expect(dailyDoses(f)).toBeNull();});
 it('requires the prescribed number of distinct valid times',()=>{expect(validateTimes(['08:00','14:00','20:00'],'3x daily')).toBe(true);expect(validateTimes(['08:00','08:00','20:00'],'3x daily')).toBe(false);expect(validateTimes(['08:00','20:00'],'3x daily')).toBe(false);expect(validateTimes(['25:00'],'daily')).toBe(false);});
 it('preserves a doctors explicit every-hours interval',()=>{expect(validateTimes(['00:00','08:00','16:00'],'Every 8 hours')).toBe(true);expect(validateTimes(['08:00','14:00','20:00'],'Every 8 hours')).toBe(false);});
 it('uses course duration from the doctor, not an assumed week',()=>{expect(courseDays('7 days')).toBe(7);expect(courseDays('2 weeks')).toBe(14);expect(courseDays('until better')).toBeNull();expect(courseDays('0 days')).toBeNull();});
 it('schedules the patients explicitly selected time in their timezone',()=>{expect(localInstant('2026-12-30','08:00','Africa/Lagos')).toBe('2026-12-30T07:00:00.000Z');});
 it('rejects a clock time that does not exist during daylight-saving change',()=>{expect(()=>localInstant('2026-03-08','02:30','America/New_York')).toThrow('does not exist');});
 it('does not allow an upcoming dose to be marked due',()=>{expect(doseState(dose('2026-12-30','pending'),new Date('2026-12-30T07:59:00Z'))).toBe('upcoming');expect(doseState(dose('2026-12-30','pending'),new Date('2026-12-30T08:00:00Z'))).toBe('due');});
 it('distinguishes missed and late doses without counting skipped doses',()=>{expect(doseState(dose('2026-12-30','pending'),new Date('2026-12-30T09:00:00Z'))).toBe('missed');expect(adherence([dose('2026-12-29'),dose('2026-12-30','taken_late'),dose('2026-12-31','skipped')])).toEqual({taken:2,total:3,onTime:1});});
 it('does not break a streak while todays remaining doses are pending',()=>{expect(streakDays([dose('2026-12-29'),dose('2026-12-30','pending')],'UTC',new Date('2026-12-30T07:00:00Z'))).toBe(1);});
 it('does not penalise a doctor-directed pause day',()=>{expect(streakDays([dose('2026-12-28'),dose('2026-12-30')],'UTC',new Date('2026-12-30T10:00:00Z'),['2026-12-29'])).toBe(2);});
});
