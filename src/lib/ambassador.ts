/** PrescriblyCare Ambassador Program rules (the database enforces the same numbers). */
export const REFERRAL_REWARD_NAIRA = 500;
export const WITHDRAWAL_MIN_PATIENTS = 5;

export const naira = (n: number) => `₦${Number(n || 0).toLocaleString("en-NG")}`;

/** Withdrawal unlocks at 5 unique referred patients with a completed consultation. */
export function milestone(completedPatients: number) {
  const done = Math.max(0, Math.min(completedPatients, WITHDRAWAL_MIN_PATIENTS));
  return {
    done,
    target: WITHDRAWAL_MIN_PATIENTS,
    percent: Math.round((done / WITHDRAWAL_MIN_PATIENTS) * 100),
    unlocked: completedPatients >= WITHDRAWAL_MIN_PATIENTS,
    remaining: Math.max(0, WITHDRAWAL_MIN_PATIENTS - completedPatients),
  };
}

export const referralLink = (code: string, origin: string = window.location.origin) => `${origin}/${encodeURIComponent(code)}`;

export const NIGERIAN_BANKS = [
  "Access Bank", "Citibank Nigeria", "Ecobank Nigeria", "Fidelity Bank", "First Bank of Nigeria", "First City Monument Bank (FCMB)",
  "Globus Bank", "Guaranty Trust Bank (GTBank)", "Heritage Bank", "Jaiz Bank", "Keystone Bank", "Kuda Microfinance Bank",
  "Moniepoint Microfinance Bank", "OPay", "PalmPay", "Polaris Bank", "Providus Bank", "Stanbic IBTC Bank", "Standard Chartered Bank",
  "Sterling Bank", "SunTrust Bank", "Titan Trust Bank", "Union Bank of Nigeria", "United Bank for Africa (UBA)", "Unity Bank",
  "VFD Microfinance Bank", "Wema Bank", "Zenith Bank",
];

export const AMBASSADOR_COMMUNITY_URL = 'https://chat.whatsapp.com/DdQTHozCMXyI9soSippOx2';
