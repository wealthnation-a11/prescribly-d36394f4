import {describe,it,expect} from 'vitest';
import {installedAppMode,shouldShowWalkthrough,safeBannerDestination,patientTab} from './patientApp';
describe('installed patient app rules',()=>{
 it('keeps regular phone browsers in web mode',()=>expect(installedAppMode(false,false)).toBe(false));
 it('recognizes Android and iOS standalone',()=>{expect(installedAppMode(true,false)).toBe(true);expect(installedAppMode(false,true)).toBe(true)});
 it('shows introduction only for first-time signed-out installed users',()=>{expect(shouldShowWalkthrough(true,false,false)).toBe(true);expect(shouldShowWalkthrough(false,false,false)).toBe(false);expect(shouldShowWalkthrough(true,true,false)).toBe(false);expect(shouldShowWalkthrough(true,false,true)).toBe(false)});
 it('allows internal banner destinations and rejects unsafe links',()=>{expect(safeBannerDestination('/book-appointment')).toBe(true);for(const url of ['//evil.com','javascript:alert(1)','https://evil.com','/../admin','/foo\\bar','/%2f%2fevil.com'])expect(safeBannerDestination(url)).toBe(false)});
 it('keeps prescription details under pharmacy',()=>expect(patientTab('/prescriptions/orders/123')).toBe('Pharmacy'));
});
