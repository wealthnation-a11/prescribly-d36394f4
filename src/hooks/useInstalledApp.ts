import { useEffect, useState } from 'react';
import { installedAppMode } from '@/lib/patientApp';
export function useInstalledApp() {
  const read = () => installedAppMode(window.matchMedia('(display-mode: standalone)').matches, Boolean((navigator as Navigator & {standalone?: boolean}).standalone));
  const [installed,setInstalled]=useState(read);
  useEffect(()=>{ const m=window.matchMedia('(display-mode: standalone)'); const change=()=>setInstalled(read()); m.addEventListener('change',change); return ()=>m.removeEventListener('change',change); },[]);
  return installed;
}
