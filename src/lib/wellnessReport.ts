export type WellnessReport = { date: string; glasses: number; water_goal: number; steps: number; step_goal: number; sleep_hours: number; meditation_minutes: number; medication_taken: number; medication_total: number };
export function wellnessProgress(report: WellnessReport) {
  return [
    `${report.glasses} / ${report.water_goal || 8} glasses`,
    `${Number(report.steps).toLocaleString()} / ${Number(report.step_goal || 10000).toLocaleString()} steps`,
    `${Number(report.sleep_hours)} hours logged`,
    `${Number(report.meditation_minutes)} min today`,
    `${report.medication_taken} / ${report.medication_total} doses taken`,
  ];
}
