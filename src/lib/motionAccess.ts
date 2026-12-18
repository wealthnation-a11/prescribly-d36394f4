import { Capacitor } from '@capacitor/core';
/** iOS requires requesting sensor permission directly within the start-button tap. */
export async function requestMotionAccess(): Promise<boolean> {
 if (Capacitor.isNativePlatform()) return true;
 if (!('DeviceMotionEvent' in window)) return false;
 try {
  const request = (DeviceMotionEvent as unknown as {requestPermission?:()=>Promise<string>}).requestPermission;
  return !request || await request() === 'granted';
 } catch {return false;}
}
