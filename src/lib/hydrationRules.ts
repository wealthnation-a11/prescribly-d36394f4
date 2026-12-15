/**
 * A glass of water can only be ticked as taken once its scheduled time has arrived.
 * Returns null when it is allowed, or the message to show the user.
 */
export function hydrationTooEarlyMessage(scheduledAt: string | Date, now: Date = new Date()): string | null {
  const due = new Date(scheduledAt);
  if (now.getTime() >= due.getTime()) return null;
  const time = due.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const mins = Math.ceil((due.getTime() - now.getTime()) / 60000);
  const wait = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`;
  return `This glass is scheduled for ${time}. Please wait ${wait} and tick it at the right time.`;
}
