import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { serviceGroups } from '@/components/patient/services';
export default function PatientServices(){
 const [params,setParams]=useSearchParams();const query=params.get('q')||'';
 const groups=serviceGroups.map(g=>({...g,items:g.items.filter(i=>(i.title+' '+g.title).toLowerCase().includes(query.toLowerCase()))}));
 return <main className="mx-auto max-w-3xl p-4 space-y-7"><div><h2 className="text-2xl font-bold tracking-tight">Your health, all in one place</h2><p className="text-sm text-muted-foreground mt-1">Find the care and everyday tools you need.</p></div><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground"/><Input aria-label="Search services" placeholder="Search services" value={query} onChange={e=>setParams(p=>{p.set('q',e.target.value);return p;})} className="pl-9 rounded-xl"/></div>{groups.map((g,index)=>g.items.length>0 && <section key={g.title} className={`service-category service-category-${index}`}><h3 className="font-bold mb-3">{g.title}</h3><div className="grid grid-cols-3 gap-3">{g.items.map(i=><Link to={i.to} key={i.title} className="service-tile"><span className="service-icon"><i.icon className="h-6 w-6" strokeWidth={1.8}/></span><span>{i.title}</span></Link>)}</div></section>)}{!groups.some(g=>g.items.length) && <p className="text-muted-foreground">No services match your search.</p>}</main>;
}
