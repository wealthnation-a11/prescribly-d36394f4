import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { installedAppMode } from '@/lib/patientApp';
export function useInstalledApp() {
  const read = () => installedAppMode(window.matchMedia('(display-mode: standalone)').matches, Capacitor.isNativePlatform() || Boolean((navigator as Navigator & {standalone?: boolean}).standalone));
  const [installed,setInstalled]=useState(read);
  useEffect(()=>{ const m=window.matchMedia('(display-mode: standalone)'); const change=()=>setInstalled(read()); m.addEventListener('change',change); return ()=>m.removeEventListener('change',change); },[]);
  return installed;
}
