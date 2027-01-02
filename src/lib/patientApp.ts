export function installedAppMode(standalone: boolean, iosStandalone = false) { return standalone || iosStandalone; }
export function shouldShowWalkthrough(installed: boolean, signedIn: boolean, seen: boolean, mobile = true) { return installed && mobile && !signedIn && !seen; }
export function safeBannerDestination(value: string) {
  return /^\/[a-zA-Z0-9][a-zA-Z0-9/_?=&-]*$/.test(value) && !value.includes('..') && !value.includes('\\');
}
export function patientTab(path: string) {
  if (path.startsWith('/consultation') || path.startsWith('/book-appointment') || path==='/chat') return 'Consult';
  if (path.startsWith('/my-prescriptions') || path.startsWith('/prescriptions') || path==='/prescription') return 'Pharmacy';
  return ['/user-dashboard','/sosa','/health-passport','/caretrack'].includes(path) ? 'Home' : 'Me';
}

export function patientShellEnabled(installed: boolean, role?: string) { return installed && ['patient','user'].includes(role || ''); }

export function limitPatientBanners<T>(banners: T[]): T[] { return banners.slice(0, 6); }
