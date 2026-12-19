import {afterEach,describe,it,expect,vi} from 'vitest';
import {buildOnboardingEmail,sendOnboardingEmails,AMBASSADOR_COMMUNITY,ONBOARDING_FROM,type WelcomeKind} from '../../supabase/functions/_shared/onboardingEmails';
describe('tailored welcomes',()=>{
 for (const kind of ['doctor','pharmacy','laboratory','logistics','hospital'] as WelcomeKind[]) {
  it(`${kind} gets its own application email and support contact`,()=>{const mail=buildOnboardingEmail(kind,'Ada','Care Centre');expect(mail.text).toContain('support@prescriblycare.com');expect(mail.text).toContain('review');expect(mail.text).not.toContain('hitting your hydration');expect(mail.html).not.toContain('Dr. Bonaventure');expect(mail.text).toContain('Care Centre');});
 }
 it('congratulates ambassadors with their link, MVP message and optional community',()=>{const mail=buildOnboardingEmail('ambassador','Ada','','PC-ADA82');expect(mail.text).toContain('MVP');expect(mail.text).toContain('₦500');expect(mail.text).toContain('five unique referred patients');expect(mail.text).toContain('https://prescriblycare.com/PC-ADA82');expect(mail.html).toContain(AMBASSADOR_COMMUNITY);expect(mail.text).toContain('Joining is optional');expect(ONBOARDING_FROM).toBe('Bonaventure Joshua Augustine <no-reply@prescriblycare.com>');});
 it('escapes names and organization text',()=>{const mail=buildOnboardingEmail('pharmacy','<script>alert(1)</script>','<img src=x>');expect(mail.html).not.toContain('<script>');expect(mail.html).not.toContain('<img');});
});
describe('onboarding delivery',()=>{
 afterEach(()=>vi.unstubAllGlobals());
 const setup=()=>{vi.stubGlobal('Deno',{env:{get:()=> 'test-only'}});const eq=vi.fn().mockResolvedValue({error:null});const rpc=vi.fn().mockResolvedValue({error:null,data:[{id:'event-1',email:'ada@example.com',kind:'ambassador',first_name:'Ada',organization:'',referral_code:'PC-ADA82'}]});return {admin:{rpc,from:()=>({update:()=>({eq})})},rpc,eq};};
 it('uses only the server-approved recipient and stable event key',async()=>{const b=setup();const f=vi.fn().mockImplementation(()=>Promise.resolve(new Response(null,{status:200})));vi.stubGlobal('fetch',f);expect(await sendOnboardingEmails(b.admin,'own-user')).toEqual({sent:1,failed:0});expect(b.rpc).toHaveBeenCalledWith('claim_onboarding_emails',{p_user_id:'own-user',p_limit:20});expect(JSON.parse(f.mock.calls[0][1].body).to).toEqual(['ada@example.com']);expect(f.mock.calls[0][1].headers['Idempotency-Key']).toBe('onboarding-event-1');expect(b.eq).toHaveBeenCalledWith('id','event-1');});
 it('does not mark provider failures as sent',async()=>{const b=setup();vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response('unavailable',{status:503})));expect(await sendOnboardingEmails(b.admin)).toEqual({sent:0,failed:1});expect(b.eq).not.toHaveBeenCalled();});
});
