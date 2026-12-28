const ORIGIN = 'https://prescriblycare.com';
const escape = (value: string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
export function buildPhase3Email(kind: string, firstName: string, payload: Record<string, unknown>) {
  let subject: string, message: string, label: string, path: string;
  if (kind === 'ambassador_earning') {
    const amount = Number(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw new Error('Invalid earning');
    subject = `You just earned ₦${amount.toLocaleString('en-NG')}! You are a real MVP 🎉`;
    message = `A patient you referred has completed a consultation, adding ₦${amount.toLocaleString('en-NG')} to your ambassador earnings. That is more than a reward: you helped someone reach the care they needed. Keep sharing your link and making a difference. We are proud to have you on the PrescriblyCare team!`;
    label = 'Celebrate in your ambassador dashboard'; path = '/ambassador';
  } else if (kind === 'ambassador_milestone') {
    subject = 'Withdrawal unlocked! Your MVP moment is here 🏆';
    message = 'Five different patients you referred have now completed consultations. Your first payout milestone is unlocked! You can request a withdrawal from your available earnings in your ambassador dashboard, subject to the usual review. Thank you for turning your influence into better access to healthcare.';
    label = 'View your earnings and request a payout'; path = '/ambassador';
  } else if (kind === 'consultation_recovery') {
    subject = 'Your care is still one step away 💙';
    message = 'It looks like you started a consultation booking but did not finish checkout. If you still need care, you can return to PrescriblyCare and continue. No pressure: we are here when you are ready. If this is an emergency, seek urgent local care instead of waiting for an online consultation.';
    label = 'Return to consultations'; path = '/consultation';
  } else if (kind === 'lab_ready') {
    subject = 'Your result is ready in PrescriblyCare';
    message = 'A result is now ready for you to view securely in your PrescriblyCare account. Sign in to review it and discuss any questions with a doctor. To protect your privacy, the result and medical details are not included in this email.';
    path = typeof payload.url === 'string' && /^\/(consultation\/labs|scan-results\/[a-f0-9-]{36})$/.test(payload.url) ? payload.url : '/lab';
    label = 'View your result securely';
  } else throw new Error('Unknown email kind');
  const greeting = `Hello ${firstName || 'there'},`;
  const url = ORIGIN + path;
  const text = `${greeting}\n\n${message}\n\n${label}: ${url}\n\nBonaventure Joshua Augustine\nFounder & CEO, PrescriblyCare\nNeed help? support@prescriblycare.com\nManage these emails: ${ORIGIN}/alarm-settings`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#17324d"><h2 style="color:#0077b6">PrescriblyCare</h2><p>${escape(greeting)}</p><p style="line-height:1.7">${escape(message)}</p><p style="margin:28px 0"><a href="${escape(url)}" style="background:#0077b6;color:white;padding:14px 18px;border-radius:12px;text-decoration:none;display:inline-block">${escape(label)}</a></p><p><strong>Bonaventure Joshua Augustine</strong><br>Founder &amp; CEO, PrescriblyCare</p><p style="font-size:12px">Need help? <a href="mailto:support@prescriblycare.com">support@prescriblycare.com</a><br><a href="${ORIGIN}/alarm-settings">Manage email reminders</a></p></div>`;
  return {subject,text,html};
}
