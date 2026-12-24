// Only known, typed facts about the cycle reach the assistant. Free text a person
// can save in her profile is never passed along.
const MODES = ['cycle', 'period', 'fertility', 'ttc', 'pregnancy', 'postpartum', 'menopause']
const DATE = /^\d{4}-\d{2}-\d{2}$/

const num = (v: unknown, min: number, max: number) => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) && n >= min && n <= max ? Math.round(n * 10) / 10 : undefined
}
const date = (v: unknown) => (typeof v === 'string' && DATE.test(v) ? v : undefined)

export function safeCycleContext(profile: Record<string, unknown> | null | undefined, cycles: unknown) {
  const p = profile ?? {}
  const mode = typeof p.mode === 'string' && MODES.includes(p.mode.toLowerCase()) ? p.mode.toLowerCase() : undefined
  const language = typeof p.language === 'string' && /^[a-z]{2,3}(-[A-Za-z]{2,4})?$/.test(p.language) ? p.language : undefined
  const recent = (Array.isArray(cycles) ? cycles : []).slice(0, 6).map((c) => ({
    cycle_start_date: date((c as Record<string, unknown>)?.cycle_start_date),
    period_length: num((c as Record<string, unknown>)?.period_length, 1, 15),
  })).filter((c) => c.cycle_start_date)
  return {
    mode,
    language,
    avg_cycle_length: num(p.avg_cycle_length, 15, 60),
    avg_period_length: num(p.avg_period_length, 1, 15),
    height_cm: num(p.height_cm, 80, 250),
    weight_kg: num(p.weight_kg, 20, 300),
    last_period_start: date(p.last_period_start),
    lmp_date: date(p.lmp_date),
    due_date: date(p.due_date),
    recent_cycles: recent,
  }
}
