export function installedAppMode(standalone: boolean, iosStandalone = false) { return standalone || iosStandalone; }
export function shouldShowWalkthrough(installed: boolean, signedIn: boolean, seen: boolean) { return installed && !signedIn && !seen; }
export function safeBannerDestination(value: string) {
  return /^\/[a-zA-Z0-9][a-zA-Z0-9/_?=&%-]*$/.test(value) && !value.includes('..') && !value.includes('\\');
}
export function patientTab(path: string) {
  if (path.startsWith('/consultation') || path.startsWith('/book-appointment') || path==='/chat') return 'Consult';
  if (path.startsWith('/my-prescriptions') || path.startsWith('/prescriptions') || path==='/prescription') return 'Pharmacy';
  return path==='/user-dashboard' ? 'Home' : 'Me';
}
