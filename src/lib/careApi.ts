import { supabase } from '@/integrations/supabase/client';
/** Staged tables are intentionally isolated here until Cloud can regenerate its types. */
export const careDb = supabase as any;
export async function careRequest<T = any>(body: Record<string, unknown>, fn = 'care-services'): Promise<T> {
 const { data, error } = await supabase.functions.invoke(fn, { body });
 if (error || data?.error) throw new Error(data?.error || 'This service is not available right now. Please try again shortly.');
 return data as T;
}
export async function careRpc<T = any>(name: string, args: Record<string, unknown> = {}): Promise<T> {
 const { data, error } = await careDb.rpc(name, args);
 if (error) throw new Error('This service is not available right now. Please try again shortly.');
 return data as T;
}
export const careKeys = { preferences: ['care-preferences'], passport: ['health-passport'], track: ['caretrack'], doctors: ['previous-doctors'] };
export interface CarePrescription { source: string; id: string; medication_index: number; medicine: string; dosage: string; frequency: string; duration: string; instructions: string; doctor_id: string; created_at: string; }
export interface PreviousDoctor { doctor_id: string; name: string; specialization: string; avatar_url?: string; last_visit: string; }
