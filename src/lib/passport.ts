export interface PassportShare { expires_at: string; revoked_at?: string | null; }

/** Whether a doctor still has access, and the live wording shown beside the share. */
export function shareStatus(share: PassportShare, now = new Date()): { state: "active" | "expired" | "revoked"; label: string } {
  if (share.revoked_at) return { state: "revoked", label: "Access revoked" };
  const left = Date.parse(share.expires_at) - now.getTime();
  if (!(left > 0)) return { state: "expired", label: "Access expired" };
  const minutes = Math.floor(left / 60000), hours = Math.floor(minutes / 60), days = Math.floor(hours / 24);
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
  if (minutes < 1) return { state: "active", label: "Access ends in less than a minute" };
  if (hours < 1) return { state: "active", label: `Access ends in ${unit(minutes, "minute")}` };
  if (days < 1) return { state: "active", label: `Access ends in ${unit(hours, "hour")}${minutes % 60 ? ` ${unit(minutes % 60, "minute")}` : ""}` };
  return { state: "active", label: `Access ends in ${unit(days, "day")}${hours % 24 ? ` ${unit(hours % 24, "hour")}` : ""}` };
}

/** Records whose title, details or status contain every word the person typed. */
export function searchRecords<T extends { title?: string; subtitle?: string; status?: string }>(records: T[], query: string): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return records;
  return records.filter((r) => {
    const text = [r.title, r.subtitle, r.status].filter(Boolean).join(" ").toLowerCase();
    return words.every((w) => text.includes(w));
  });
}
