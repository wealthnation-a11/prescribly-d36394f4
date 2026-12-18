/** Sleep times describe the night ending on the patient's local calendar date. */
export function localDate(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function sleepHours(bed: string, wake: string) {
  const parse = (time: string) => {
    if (!/^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time)) return NaN;
    const [h,m] = time.split(':').map(Number); return h*60+m;
  };
  const b=parse(bed),w=parse(wake);
  if (!Number.isFinite(b+w) || b===w) return 0;
  return Math.round((((w-b+1440)%1440)/60)*100)/100;
}
export function sleepQualityName(quality: number) {
  return ['poor','fair','okay','good','excellent'][Math.max(0,Math.min(4,quality-1))];
}
