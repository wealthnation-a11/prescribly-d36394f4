/** Owner-funded OpenAI only. Never forward credentials or health payloads into logs. */
import { fallbackModel } from './aiRules.ts';
export { AI_CARE_RULES } from './aiRules.ts';
export const OPENAI_MODELS = {
  chat: Deno.env.get('OPENAI_CHAT_MODEL') || 'gpt-6.2-sol',
  vision: Deno.env.get('OPENAI_VISION_MODEL') || 'gpt-6.2-sol',
  transcription: Deno.env.get('OPENAI_TRANSCRIBE_MODEL') || 'gpt-4o-mini-transcribe',
  speech: Deno.env.get('OPENAI_SPEECH_MODEL') || 'gpt-4o-mini-tts',
  existing: { diagnosis:'gpt-4o', enhanced:'gpt-4o-mini', companion:'gpt-4o-mini', secureDiagnosis:'gpt-4o-mini', validatedDiagnosis:'gpt-5-2025-08-07', dailyQuestions:'gpt-4o-mini' },
  image: Deno.env.get('OPENAI_IMAGE_MODEL') || 'gpt-image-1.5',
};
export class OpenAIError extends Error {
  constructor(public status: number, public code: string) { super('OpenAI unavailable'); }
}
export async function openaiRequest(path: string, body: Record<string, unknown> | FormData, retried = false): Promise<Response> {
  const key = Deno.env.get('OPENAI_API_KEY');
  if (!key) throw new OpenAIError(503, 'key_missing');
  if (!['chat/completions','responses','audio/transcriptions','audio/speech','images/generations'].includes(path)) throw new OpenAIError(400,'invalid_endpoint');
  let response: Response;
  try {
    response = await fetch(`https://api.openai.com/v1/${path}`, {
      method: 'POST', headers: { Authorization: `Bearer ${key}`, ...(body instanceof FormData ? {} : { 'Content-Type': 'application/json' }) },
      body: body instanceof FormData ? body : JSON.stringify(body), signal: AbortSignal.timeout(120000),
    });
  } catch { throw new OpenAIError(503, 'connection_error'); }
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    const code = typeof error?.error?.code === 'string' ? error.error.code : 'provider_error';
    // A configured model the account cannot use must not take a feature down: retry once with a known model.
    const retryModel = !retried && !(body instanceof FormData) ? fallbackModel(body.model, code, path) : null;
    if (retryModel) {
      console.error('AI model unavailable, using fallback', path);
      return openaiRequest(path, { ...(body as Record<string, unknown>), model: retryModel }, true);
    }
    // Only an allowlisted code is retained. Never error messages/request bodies.
    throw new OpenAIError(response.status, ['insufficient_quota','rate_limit_exceeded','model_not_found','invalid_api_key'].includes(code) ? code : 'provider_error');
  }
  return response;
}
export const openaiChat = (body: Record<string, unknown>) => openaiRequest('chat/completions', { model: OPENAI_MODELS.chat, ...body, store: false });
export const openaiResponses = (body: Record<string, unknown>) => openaiRequest('responses', { ...body, model: OPENAI_MODELS.vision, store: false });
export const openaiImage = (body: Record<string, unknown>) => openaiRequest('images/generations', { ...body, model: OPENAI_MODELS.image });
export const aiUnavailableMessage = 'Our health helper is busy right now. Please try again shortly, or book a doctor.';
export function logAIError(feature: string, error: unknown) {
  console.error('AI service unavailable', feature, error instanceof OpenAIError ? error.code : 'application_error');
}
/** Responses SSE iterator shared by scans and long blog jobs. */
export async function* responseEvents(response: Response): AsyncGenerator<any> {
  if (!response.body) throw new OpenAIError(503, 'empty_response');
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let buffer = ''; let completed = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      let newline: number;
      while ((newline = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, newline).trim(); buffer = buffer.slice(newline + 1);
        if (!line.startsWith('data:') || line.slice(5).trim() === '[DONE]') continue;
        let event: any;
        try { event = JSON.parse(line.slice(5).trim()); } catch { continue; }
        if (event.type === 'error' || event.type === 'response.failed' || event.type === 'response.incomplete') throw new OpenAIError(503, 'incomplete_response');
        if(event.type === 'response.completed') completed = true;
        yield event;
      }
      if (done) break;
    }
    if(!completed) throw new OpenAIError(503, 'incomplete_response');
  } finally { reader.releaseLock(); }
}
