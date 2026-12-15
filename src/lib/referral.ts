import { supabase } from "@/integrations/supabase/client";

const KEY = "pc_referral_code";
const CODE_RE = /^PC-[A-Z]{1,6}[0-9]{2,4}$/;

/** Remember a ?ref=CODE link so it can be applied when the visitor signs up or books. */
export function captureReferralFromUrl(search: string = window.location.search) {
  const code = new URLSearchParams(search).get("ref")?.trim().toUpperCase();
  if (code && CODE_RE.test(code)) {
    try { localStorage.setItem(KEY, code); } catch { /* storage unavailable */ }
  }
}

export const storedReferralCode = (): string | null => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};

/** Link the signed-in patient to the ambassador whose link they used. Safe to call repeatedly. */
export async function claimStoredReferral() {
  const code = storedReferralCode();
  if (!code) return;
  const { error } = await supabase.rpc("claim_referral" as any, { _code: code });
  // The answer is final either way (linked, own code, or already a patient), so stop retrying.
  if (!error) {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
  }
}
