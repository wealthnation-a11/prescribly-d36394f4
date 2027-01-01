import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { careDb, careKeys } from '@/lib/careApi';
export function useCarePreferences() {
 const { user }=useAuth(),client=useQueryClient();
 const query=useQuery({queryKey:[...careKeys.preferences,user?.id],enabled:!!user,queryFn:async()=>{const {data,error}=await careDb.from('care_preferences').select('*').eq('user_id',user!.id).maybeSingle();if(error)throw new Error('Your preferences could not load. Please try again.');return data||{seen_intros:[],language:'en',sosa_passport_allowed:false,speak_replies:false};},retry:false});
 const save=useMutation({mutationFn:async(patch:Record<string,unknown>)=>{if(!user)throw new Error('Please sign in');const {error}=await careDb.from('care_preferences').upsert({user_id:user.id,...patch,updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error)throw new Error('Your preference could not save. Please try again.');},onSuccess:()=>client.invalidateQueries({queryKey:careKeys.preferences})});
 return { ...query,save,markSeen:(feature:string)=>save.mutateAsync({seen_intros:[...new Set([...(query.data?.seen_intros||[]),feature])]}) };
}
