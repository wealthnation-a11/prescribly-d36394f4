/** Keep encounter links aligned with the most recent visit shown to the doctor. */
export function latestEncounter(
  current: { last_seen: string; last_session_id: string | null; last_appointment_id: string | null },
  next: { when: string; session?: string; appointment?: string },
) {
  if (new Date(next.when).getTime() < new Date(current.last_seen).getTime()) return {};
  return { last_session_id: next.session ?? null, last_appointment_id: next.appointment ?? null };
}