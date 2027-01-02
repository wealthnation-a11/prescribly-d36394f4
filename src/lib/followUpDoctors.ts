export interface FollowUpDoctor { doctor_id: string; name: string; specialization?: string; avatar_url?: string; last_visit?: string; }

/**
 * Doctors a patient can continue with after a consultation ends: the doctor
 * she just spoke to comes first, then every other doctor she has consulted,
 * most recent visit first, each listed once.
 */
export function followUpDoctors(last: FollowUpDoctor | null, previous: FollowUpDoctor[] = []): FollowUpDoctor[] {
  const seen = new Set<string>();
  const out: FollowUpDoctor[] = [];
  const rest = [...previous].sort((a, b) => Date.parse(b.last_visit || "") - Date.parse(a.last_visit || "") || a.doctor_id.localeCompare(b.doctor_id));
  const known = last ? rest.find((d) => d.doctor_id === last.doctor_id) : undefined;
  for (const d of [last ? { ...known, ...last, specialization: last.specialization || known?.specialization, avatar_url: last.avatar_url || known?.avatar_url, last_visit: last.last_visit || known?.last_visit } : null, ...rest]) {
    if (!d?.doctor_id || seen.has(d.doctor_id)) continue;
    seen.add(d.doctor_id);
    out.push(d);
  }
  return out;
}

/** Booking link that opens the consultation flow with this doctor already chosen. */
export const followUpLink = (doctorId: string) => `/consultation?doctor=${encodeURIComponent(doctorId)}`;
