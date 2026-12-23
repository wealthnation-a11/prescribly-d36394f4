import {describe,it,expect} from 'vitest';
import {installedAppMode,shouldShowWalkthrough,safeBannerDestination,patientTab,patientShellEnabled} from './patientApp';
describe('installed patient app rules',()=>{
 it('keeps regular phone browsers in web mode',()=>expect(installedAppMode(false,false)).toBe(false));
 it('recognizes Android and iOS standalone',()=>{expect(installedAppMode(true,false)).toBe(true);expect(installedAppMode(false,true)).toBe(true)});
 it('shows introduction only for first-time signed-out installed users',()=>{expect(shouldShowWalkthrough(true,false,false)).toBe(true);expect(shouldShowWalkthrough(false,false,false)).toBe(false);expect(shouldShowWalkthrough(true,true,false)).toBe(false);expect(shouldShowWalkthrough(true,false,true)).toBe(false)});
 it('allows internal banner destinations and rejects unsafe links',()=>{expect(safeBannerDestination('/book-appointment')).toBe(true);for(const url of ['//evil.com','javascript:alert(1)','https://evil.com','/../admin','/foo\\bar','/%2f%2fevil.com'])expect(safeBannerDestination(url)).toBe(false)});
 it('never shows the introduction on desktop',()=>expect(shouldShowWalkthrough(true,false,false,false)).toBe(false));
 it('replaces navigation only for installed patient accounts',()=>{expect(patientShellEnabled(true,'patient')).toBe(true);expect(patientShellEnabled(true,'user')).toBe(true);expect(patientShellEnabled(false,'patient')).toBe(false);for(const role of ['doctor','admin','pharmacy','laboratory','logistics','hospital',undefined])expect(patientShellEnabled(true,role)).toBe(false)});
 it('keeps prescription details under pharmacy',()=>expect(patientTab('/prescriptions/orders/123')).toBe('Pharmacy'));
});
