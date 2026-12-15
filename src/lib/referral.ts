import { supabase } from "@/integrations/supabase/client";

const KEY = "pc_referral_code";
const CODE_RE = /^PC-[A-Z]{1,6}[0-9]{2,4}$/;

/** Returns the ambassador code in its stored form, or null when the text is not a code. */
export function normalizeReferralCode(raw: string | null | undefined): string | null {
  const code = raw?.trim().toUpperCase();
  return code && CODE_RE.test(code) ? code : null;
}

export function storeReferralCode(code: string) {
  try { localStorage.setItem(KEY, code); } catch { /* storage unavailable */ }
}

/** Older ?ref=CODE links still work: remember the code so it applies when the visitor signs up. */
export function captureReferralFromUrl(search: string = window.location.search) {
  const code = normalizeReferralCode(new URLSearchParams(search).get("ref"));
  if (code) storeReferralCode(code);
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
