/** Stored clinic calendar date and time, without guessing a date from a time-only string. */
export function storedAppointmentTime(row: { scheduled_date?: string | null; scheduled_time?: string | null }) {
  if (!row.scheduled_date || !row.scheduled_time) return null;
  const time = row.scheduled_time.includes('T') ? row.scheduled_time.split('T')[1]?.slice(0,5) : row.scheduled_time.slice(0,5);
  if (!/^\d{2}:\d{2}$/.test(time || '')) return null;
  return `${row.scheduled_date} ${time}`;
}
