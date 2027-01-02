import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery,useMutation,useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { careDb } from '@/lib/careApi';
import CareLayout,{CareError} from '@/components/care/CareLayout';
export default function CareTrackSettings(){
 const client=useQueryClient(),[values,setValues]=useState<Record<string,number>|null>(null);
 const query=useQuery({queryKey:['caretrack-settings'],queryFn:async()=>{const {data,error}=await careDb.from('caretrack_reward_settings').select('*').single();if(error)throw new Error('Reward settings could not load');return data;},retry:false});
 const save=useMutation({mutationFn:async()=>{const {error}=await careDb.from('caretrack_reward_settings').update(values).eq('id',true);if(error)throw new Error('Reward settings could not save. Only administrators can change them.');},onSuccess:()=>{client.invalidateQueries({queryKey:['caretrack-settings']});setValues(null);}});
 const config=values||query.data;
 return <CareLayout title="CareTrack rewards" subtitle="Administrator settings"><Button asChild variant="outline"><Link to="/admin">Back to admin dashboard</Link></Button>{query.isLoading?<p role="status">Loading settings...</p>:query.error?<CareError message={query.error.message} retry={()=>query.refetch()}/>:<form className="rounded-2xl border bg-card p-5 space-y-4" onSubmit={e=>{e.preventDefault();save.mutate();}}>{[['dose_points','Points per on-time dose',0,100],['course_points','Course completion bonus',0,1000],['on_time_minutes','On-time window in minutes',1,120],['short_streak_days','First trophy, days',1,365],['long_streak_days','Second trophy, days',1,365]].map(([key,label,min,max])=><div key={key}><Label htmlFor={String(key)}>{label}</Label><Input id={String(key)} type="number" min={Number(min)} max={Number(max)} step="1" required value={config?.[key]??''} onChange={e=>setValues(v=>({...query.data,...v,[key]:Number(e.target.value)}))}/></div>)}<p className="text-xs text-muted-foreground">Changes apply to future rewards only. Existing balances and awards are not rewritten.</p><Button type="submit" disabled={!values||save.isPending}>{save.isPending?'Saving...':'Save reward settings'}</Button>{save.error&&<p role="alert" className="text-destructive text-sm">{save.error.message}</p>}{save.isSuccess&&<p role="status" className="text-sm">Reward settings saved.</p>}</form>}</CareLayout>;
}
