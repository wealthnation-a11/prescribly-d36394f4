import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Switch } from '@/components/ui/switch';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { toast } from '@/hooks/use-toast';
export default function AutomationSettings() {
 const {user} = useAuth();const qc = useQueryClient();
 const {data,isLoading,isError} = useQuery({queryKey:['automation-settings',user?.id],enabled:!!user,queryFn:async()=>{
  const {error} = await supabase.rpc('set_my_automation_timezone',{p_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone});if(error)throw error;
  const [preferences,women] = await Promise.all([supabase.from('automation_preferences').select('*').eq('user_id',user!.id).single(),supabase.from('women_profiles').select('notifications_enabled').eq('user_id',user!.id).maybeSingle()]);
  if(preferences.error)throw preferences.error;if(women.error)throw women.error;
  return {preferences:preferences.data,women:women.data};
 }});
 const save = useMutation({mutationFn:async (values:{wellness_enabled?:boolean;emails_enabled?:boolean;women?:boolean})=>{
  const result = values.women !== undefined ? await supabase.from('women_profiles').update({notifications_enabled:values.women}).eq('user_id',user!.id) : await supabase.from('automation_preferences').update(values).eq('user_id',user!.id);
  if(result.error)throw result.error;
 },onSuccess:()=>{qc.invalidateQueries({queryKey:['automation-settings']});toast({title:'Reminder preferences saved'});},onError:()=>toast({title:'Preferences could not save',variant:'destructive'})});
 return <Card className="mb-4"><CardHeader><CardTitle className="text-base">Your automatic reminders</CardTitle></CardHeader><CardContent className="space-y-4 text-sm">{isLoading?<p>Loading preferences…</p>:isError?<p>Preferences could not load. Please refresh.</p>:data&&<>
 <p className="text-xs text-muted-foreground">Times follow your device: {data.preferences.timezone}. Phone permission is required for lock-screen alerts.</p>
 <label className="flex justify-between gap-4 items-center"><span>Daily wellness alerts<span className="block text-xs text-muted-foreground">6 AM challenges, 8 AM water and 8 PM bedtime</span></span><Switch aria-label="Daily wellness alerts" checked={data.preferences.wellness_enabled} disabled={save.isPending} onCheckedChange={v=>save.mutate({wellness_enabled:v})}/></label>
 <label className="flex justify-between gap-4 items-center"><span>Result, consultation and ambassador emails</span><Switch aria-label="Automatic email reminders" checked={data.preferences.emails_enabled} disabled={save.isPending} onCheckedChange={v=>save.mutate({emails_enabled:v})}/></label>
 {data.women&&<label className="flex justify-between gap-4 items-center"><span>Women's Health phone reminders<span className="block text-xs text-muted-foreground">Cycle predictions, pregnancy milestones and check-ins. Some details may appear on your lock screen.</span></span><Switch aria-label="Women's Health phone reminders" checked={!!data.women.notifications_enabled} disabled={save.isPending} onCheckedChange={v=>save.mutate({women:v})}/></label>}
 </>}</CardContent></Card>;
}
