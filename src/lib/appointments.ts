/** Columns that actually exist on `appointments`. */
export const APPOINTMENT_COLUMNS =
  "id, patient_id, doctor_id, facility_id, appointment_type, status, scheduled_date, scheduled_time, notes, reason, payment_status, payment_amount, created_at, updated_at";

/** Local YYYY-MM-DD for a date (appointments store the clinic's calendar date). */
export const localDateKey = (d: Date = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Combine the stored date + time text into one ISO-like local datetime string. */
export function appointmentDateTime(row: { scheduled_date?: string | null; scheduled_time?: string | null; created_at?: string | null }): string {
  if (!row.scheduled_date) return row.created_at ?? new Date().toISOString();
  const raw = (row.scheduled_time ?? "").trim();
  // Older rows may hold a full timestamp in the time column.
  if (raw.includes("T")) return raw;
  const hhmm = /^\d{1,2}:\d{2}/.test(raw) ? raw.slice(0, 5).padStart(5, "0") : "09:00";
  return `${row.scheduled_date}T${hhmm}:00`;
}

/**
 * Adds the fields the doctor screens work with (one combined start time, fee,
 * duration, home-visit address) on top of the stored appointment row.
 */
export function normalizeAppointment<T extends Record<string, any>>(row: T) {
  const address = typeof row.notes === "string" && row.notes.startsWith("Home visit address: ")
    ? row.notes.replace("Home visit address: ", "")
    : null;
  return {
    ...row,
    scheduled_time: appointmentDateTime(row),
    consultation_fee: Number(row.payment_amount ?? 0),
    duration_minutes: 20,
    patient_address: address,
    notes: row.reason || (address ? null : row.notes) || null,
  };
}
