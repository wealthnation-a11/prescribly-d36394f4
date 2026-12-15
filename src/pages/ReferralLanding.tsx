import { lazy, Suspense } from "react";
import { Navigate, useParams } from "react-router-dom";
import { normalizeReferralCode, storeReferralCode } from "@/lib/referral";

const NotFound = lazy(() => import("./NotFound"));

/** Ambassador links look like prescriblycare.com/PC-ADE82: remember the code, then start sign-up. */
export default function ReferralLanding() {
  const { refCode } = useParams();
  const code = normalizeReferralCode(refCode);
  if (!code) {
    return (
      <Suspense fallback={null}>
        <NotFound />
      </Suspense>
    );
  }
  storeReferralCode(code);
  return <Navigate to="/register" replace />;
}
