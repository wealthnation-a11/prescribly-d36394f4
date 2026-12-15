/** Doctor availability stores the day as a number, Sunday = 0 … Saturday = 6 (same as Date#getDay). */
export const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const;
export type DayName = (typeof DAY_NAMES)[number];

export const dayIndex = (name: string): number =>
  DAY_NAMES.findIndex((d) => d.toLowerCase() === String(name).trim().toLowerCase());

export const dayName = (index: number | null | undefined): DayName | undefined =>
  typeof index === "number" ? DAY_NAMES[index] : undefined;
