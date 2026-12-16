/**
 * Where a signed-in account belongs in the doctor area.
 * The doctor role is granted by the backend only once an application is approved,
 * so an applicant who is still waiting (or was declined) sees the review screen.
 */
export type DoctorHome = "dashboard" | "pending" | "none";

export const doctorHome = (role: string | null | undefined, verificationStatus: string | null | undefined): DoctorHome => {
  if (role === "doctor" && verificationStatus === "approved") return "dashboard";
  if (verificationStatus) return "pending";
  return "none";
};
