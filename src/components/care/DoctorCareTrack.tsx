import { useQuery,useMutation,useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { careRequest,careRpc,careKeys } from '@/lib/careApi';
import { Button } from '@/components/ui/button';
import { Link } from 'react-router-dom';
export default function DoctorCareTrack({patientId}:{patientId:string}){
 const {user}=useAuth(),client=useQueryClient();
 const courses=useQuery({queryKey:['doctor-caretrack',user?.id,patientId],enabled:!!user,queryFn:()=>careRequest<{plans:any[]}>({action:'doctor_courses',patient_id:patientId}),retry:false});
 const pause=useMutation({mutationFn:({id,paused}:{id:string;paused:boolean})=>careRpc('set_caretrack_pause',{p_plan:id,p_paused:paused}),onSuccess:()=>{client.invalidateQueries({queryKey:['doctor-caretrack']});client.invalidateQueries({queryKey:careKeys.track});}});
 return <section className="rounded-2xl border bg-card p-4 space-y-3"><div className="flex flex-wrap gap-3 items-center justify-between"><h2 className="font-bold">Patient care follow-up</h2><Button asChild variant="outline"><Link to={`/doctor/passport/${patientId}`}>View shared Health Passport</Link></Button></div><p className="text-xs text-muted-foreground">Passport access requires the patient's permission. Only you can pause your own prescribed CareTrack courses.</p>{courses.data?.plans.map(p=><div key={p.id} className="flex gap-3 items-center rounded-xl border p-3"><div className="flex-1"><p className="font-semibold text-sm">{p.medicine}</p><p className="text-xs text-muted-foreground">{p.frequency} · {p.status}</p></div>{p.status!=='completed'&&<Button size="sm" disabled={pause.isPending} onClick={()=>pause.mutate({id:p.id,paused:p.status!=='paused'})}>{p.status==='paused'?'Resume course':'Pause course'}</Button>}</div>)}{courses.error&&<p className="text-xs text-muted-foreground">CareTrack courses are unavailable right now.</p>}{pause.error&&<p role="alert" className="text-xs text-destructive">{pause.error.message}</p>}</section>;
}
