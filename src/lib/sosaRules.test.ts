import { describe,it,expect } from 'vitest';
import { supportedLanguage,emergencyWarning } from '../../supabase/functions/_shared/sosaRules';
describe('SOSA safety and language rules',()=>{
 it('supports exactly the five chosen launch languages',()=>{for(const l of ['en','pcm','ha','yo','ig'])expect(supportedLanguage(l)).toBe(true);for(const l of ['fr','unknown','auto'])expect(supportedLanguage(l)).toBe(false);});
 it('raises urgent guidance for danger signs without diagnosing',()=>{expect(emergencyWarning('I cannot breathe')).toBe(true);expect(emergencyWarning('severe chest pain')).toBe(true);expect(emergencyWarning('How can I improve my sleep?')).toBe(false);});
});
