import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { captureReferralFromUrl, claimStoredReferral } from "@/lib/referral";

/** Captures ?ref=CODE on any page and applies it once the visitor is signed in. */
export function ReferralCapture() {
  const { search } = useLocation();
  const { user } = useAuth();
  useEffect(() => captureReferralFromUrl(search), [search]);
  useEffect(() => {
    if (user?.id) void claimStoredReferral();
  }, [user?.id]);
  return null;
}
