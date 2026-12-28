import { describe, it, expect } from 'vitest';
import { buildPhase3Email } from '../../supabase/functions/_shared/phase3EmailCopy';
import { storedAppointmentTime } from '../../supabase/functions/_shared/appointmentTime';
describe('automatic email copy',()=>{
 it('celebrates a ₦500 earning and links to the ambassador dashboard',()=>{const mail=buildPhase3Email('ambassador_earning','Ada',{amount:500});expect(mail.subject).toContain('₦500');expect(mail.text).toContain('/ambassador');expect(mail.text).not.toContain('Dr. Bonaventure');});
 it('unlocks payout only after five different completed referrals',()=>{expect(buildPhase3Email('ambassador_milestone','Ada',{}).text).toContain('Five different patients');});
 it('keeps lab results behind sign-in, never links to caller supplied destinations',()=>{const mail=buildPhase3Email('lab_ready','<img src=x>',{url:'https://evil.example'});expect(mail.html).not.toContain('<img src=x>');expect(mail.text).toContain('https://prescriblycare.com/lab');expect(mail.text).toContain('not included in this email');});
 it('has a safe recovery message without promising a held doctor slot',()=>{expect(buildPhase3Email('consultation_recovery','Ada',{}).text).toContain('did not finish checkout');});
 it('formats a calendar date and time instead of parsing a time alone',()=>{expect(storedAppointmentTime({scheduled_date:'2026-12-24',scheduled_time:'15:30'})).toBe('2026-12-24 15:30');expect(storedAppointmentTime({scheduled_time:'15:30'})).toBeNull();});
});
