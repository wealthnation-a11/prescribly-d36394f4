export const ONBOARDING_FROM = 'Bonaventure Joshua Augustine <no-reply@prescriblycare.com>';
export const AMBASSADOR_COMMUNITY = 'https://chat.whatsapp.com/DdQTHozCMXyI9soSippOx2';
const SITE = 'https://prescriblycare.com';
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export type WelcomeKind = 'doctor' | 'pharmacy' | 'laboratory' | 'logistics' | 'hospital' | 'ambassador';
const PARTNERS = {
 doctor: { title: 'Welcome to the PrescriblyCare Medical Network', intro: 'Thank you for bringing your expertise and compassion to our medical community. Your application has been received for review.', steps: ['Our team will review your professional credentials and application. Registration is not yet approval to practise on the platform.', 'After approval, sign in through the Doctor Portal to complete your profile, set your availability and consultation fees, and manage your consultations.'], path: '/doctor-login', button: 'Open Doctor Portal' },
 pharmacy: { title: 'Welcome to the PrescriblyCare Pharmacy Network', intro: 'Thank you for helping us bring care closer to home. We have received your pharmacy application.', steps: ['Our team will review your pharmacy details and licence before activating access.', 'After approval, use your pharmacy dashboard to manage inventory, handle prescription orders and coordinate deliveries with logistics partners.'], path: '/pharmacy-portal', button: 'Open Pharmacy Portal' },
 laboratory: { title: 'Welcome to the PrescriblyCare Diagnostics Network', intro: 'Reliable diagnostics are an important part of better care. Thank you for submitting your laboratory application.', steps: ['Our team will review your laboratory details and registration credentials.', 'After approval, use your laboratory dashboard to manage your service information and follow available laboratory requests.'], path: '/laboratory-portal', button: 'Open Laboratory Portal' },
 logistics: { title: 'Welcome to PrescriblyCare Health Logistics', intro: 'Every carefully handled delivery helps someone continue their care. Thank you for submitting your logistics application.', steps: ['Our team will review your company details and registration information before activating access.', 'After approval, follow assigned deliveries through your dashboard. Confirm delivery only with the customer’s six-digit delivery code.'], path: '/logistics-portal', button: 'Open Logistics Portal' },
 hospital: { title: 'Welcome to the PrescriblyCare Hospital & Clinic Network', intro: 'Thank you for partnering with our vision of connected care. Your hospital or clinic application has been received.', steps: ['Our team will review your facility details before approving your partnership.', 'After approval, use the Hospital & Clinic Portal to manage your facility and patient registration codes, subject to the patient’s authorised access.'], path: '/hospital-portal', button: 'Open Hospital & Clinic Portal' },
};
export function buildOnboardingEmail(kind: WelcomeKind, firstName = '', organization = '', referralCode = '') {
 const greeting = firstName.trim() ? `Hi ${firstName.trim().slice(0,80)},` : 'Hello,';
 const ambassador = kind === 'ambassador';
 const p = ambassador ? null : PARTNERS[kind];
 if (!ambassador && !p) throw new Error('Unknown welcome category');
 const title = ambassador ? "Welcome to the Inner Circle. You're the Real MVP! 🏆" : p!.title;
 const intro = ambassador ? 'Congratulations! You are officially a PrescriblyCare Ambassador. You are one of the real MVPs here: the people who turn a simple shared link into a chance for someone to find care.' : p!.intro;
 const steps = ambassador ? ['This is more than a referral programme. Your voice can help someone take that first step towards looking after their health. We are delighted to have you on our team.', 'Earn ₦500 each time a patient who registered through your link completes a consultation.', 'Payout requests unlock after five unique referred patients complete consultations. Requests are reviewed before payment to your Nigerian bank account.', 'Open your ambassador dashboard for your referral link, referral history and earnings. Keep sharing thoughtfully: completed consultations earn rewards, not link clicks.'] : p!.steps;
 const url = SITE + (ambassador ? '/ambassador' : p!.path);
 const referral = ambassador && /^PC-[A-Z0-9]{3,20}$/.test(referralCode) ? `${SITE}/${encodeURIComponent(referralCode)}` : '';
 const button = ambassador ? 'Open my Ambassador Dashboard' : p!.button;
 const text = [greeting, '', title, organization ? `Application: ${organization.slice(0,150)}` : '', intro, '', ...steps, '', `${button}: ${url}`, referral ? `Your referral link: ${referral}` : '', ambassador ? `Join our WhatsApp Community for news and encouragement: ${AMBASSADOR_COMMUNITY}. Joining is optional.` : '', 'Need help? Email support@prescriblycare.com.', '', 'With warm regards,', 'Bonaventure Joshua Augustine', 'Founder & CEO, PrescriblyCare', 'Doctor in your pocket'].filter(Boolean).join('\n\n');
 const a = (href: string,label: string,green=false) => `<a href="${href}" style="display:inline-block;margin:8px 0;background:${green?'#15803d':'#1d4ed8'};color:white;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold">${label}</a>`;
 const html = `<div style="background:#eff6ff;padding:24px 12px;font-family:Arial,sans-serif;color:#0f172a"><div style="max-width:560px;margin:auto;background:white;border-radius:18px;overflow:hidden"><div style="background:#1d4ed8;padding:26px;color:white"><strong style="font-size:24px">PrescriblyCare</strong><p style="margin-bottom:0">Doctor in your pocket</p></div><div style="padding:28px;line-height:1.7"><p>${escape(greeting)}</p><h1 style="font-size:24px;line-height:1.3">${escape(title)}</h1>${organization?`<p><strong>${escape(organization.slice(0,150))}</strong></p>`:''}<p>${escape(intro)}</p>${steps.map(s=>`<p style="background:#f1f5f9;padding:14px;border-radius:10px">${escape(s)}</p>`).join('')}${a(url,button)}${referral?`<p>Your referral link:<br><a href="${referral}">${escape(referral)}</a></p>`:''}${ambassador?`<p>Let’s grow together. Join our WhatsApp community for updates, ideas and encouragement. Joining is your choice.</p>${a(AMBASSADOR_COMMUNITY,'Join the Ambassador WhatsApp Community',true)}`:''}<p>Need a hand? <a href="mailto:support@prescriblycare.com">support@prescriblycare.com</a></p><p>With warm regards,<br><strong>Bonaventure Joshua Augustine</strong><br>Founder &amp; CEO, PrescriblyCare<br><em>Doctor in your pocket</em></p></div></div></div>`;
 return { subject: title, html, text };
}

declare const Deno: { env: { get(name: string): string | undefined } };
type Admin = { rpc(name: string,args: Record<string,unknown>): PromiseLike<{data: unknown;error: unknown}>; from(name:string): {update(value:Record<string,string>): {eq(name:string,value:string): PromiseLike<{error:unknown}>}} };
type Due = {id:string;email:string;kind:WelcomeKind;first_name:string;organization:string;referral_code:string};
export async function sendOnboardingEmails(admin: Admin,userId?:string) {
 const key = Deno.env.get('LOVABLE_API_KEY'), resend = Deno.env.get('RESEND_API_KEY');
 if (!key || !resend) throw new Error('Email sending is not configured');
 const {data,error} = await admin.rpc('claim_onboarding_emails',{p_user_id:userId??null,p_limit:20});
 if (error) throw error;
 let sent=0,failed=0;
 for (const row of (data??[]) as Due[]) {
  try {
   const mail=buildOnboardingEmail(row.kind,row.first_name,row.organization,row.referral_code);
   const res=await fetch('https://connector-gateway.lovable.dev/resend/emails',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${key}`,'X-Connection-Api-Key':resend,'Idempotency-Key':`onboarding-${row.id}`},body:JSON.stringify({from:ONBOARDING_FROM,to:[row.email],reply_to:'support@prescriblycare.com',...mail})});
   if (!res.ok) { console.error(`onboarding email failed [${res.status}]: ${(await res.text()).slice(0,300)}`); failed++; continue; }
   await res.body?.cancel();
   const {error:markError}=await admin.from('onboarding_emails').update({sent_at:new Date().toISOString()}).eq('id',row.id);
   if (markError) {failed++; console.error('onboarding email: could not record delivery');} else sent++;
  } catch {failed++;console.error('onboarding email attempt failed');}
 }
 return {sent,failed};
}
