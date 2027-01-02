import { describe, expect, it } from 'vitest';
import { AI_CARE_RULES, fallbackModel } from '../../supabase/functions/_shared/aiRules';

describe('shared AI quality rules', () => {
  it('every assistant is told to use plain words, never diagnose or prescribe, and put 112 first for danger signs', () => {
    expect(AI_CARE_RULES).toMatch(/plain everyday words/);
    expect(AI_CARE_RULES).toMatch(/never a diagnosis/);
    expect(AI_CARE_RULES).toMatch(/Never prescribe/);
    expect(AI_CARE_RULES).toMatch(/call 112/);
    expect(AI_CARE_RULES).not.toMatch(/—/);
  });
  it('retries once with a working model only when the configured model is missing', () => {
    expect(fallbackModel('gpt-6.2-sol', 'model_not_found', 'responses')).toBe('gpt-4o');
    expect(fallbackModel('gpt-6.2-sol', 'model_not_found', 'chat/completions')).toBe('gpt-4o');
    expect(fallbackModel('gpt-4o', 'model_not_found', 'responses')).toBeNull();
    expect(fallbackModel('gpt-6.2-sol', 'insufficient_quota', 'responses')).toBeNull();
    expect(fallbackModel('gpt-6.2-sol', 'invalid_api_key', 'chat/completions')).toBeNull();
    expect(fallbackModel('gpt-4o-mini-tts', 'model_not_found', 'audio/speech')).toBeNull();
  });
});
