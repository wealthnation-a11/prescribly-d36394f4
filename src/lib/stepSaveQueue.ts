/** Keep sensor batches until saved and never run overlapping saves from one tracker. */
export function createStepSaveQueue(save: (delta: number) => Promise<void>) {
 let pending=0;
 let active: Promise<void> | null=null;
 const flush = (): Promise<void> => {
  if(active) return active;
  if(!pending) return Promise.resolve();
  const delta=pending; pending=0;
  active=save(delta).catch(error=>{pending+=delta; throw error;}).finally(()=>{active=null;});
  return active;
 };
 return {add(delta:number){if(Number.isInteger(delta)&&delta>0)pending+=delta;}, flush, get pending(){return pending;}};
}
