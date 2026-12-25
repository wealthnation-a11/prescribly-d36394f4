import { createContext, useContext, useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Home, Stethoscope, Pill, CircleUserRound, ArrowLeft } from 'lucide-react';
import { useInstalledApp } from '@/hooks/useInstalledApp';
import { Logo } from '@/components/Logo';
import { NotificationBell } from '@/components/NotificationBell';
import { patientTab, patientShellEnabled } from '@/lib/patientApp';
import { serviceGroups } from './services';
import { useAuth } from '@/contexts/AuthContext';
import ThemeToggle from './ThemeToggle';
const AppContext=createContext(false);
export const usePatientApp=()=>useContext(AppContext);
export default function PatientAppLayout(){
 const installed=useInstalledApp(); const {pathname}=useLocation(); const {userProfile}=useAuth();
 const active=patientShellEnabled(installed,userProfile?.role);
 useEffect(()=>{if(active) document.body.classList.add('patient-installed');return ()=>document.body.classList.remove('patient-installed');},[active]);
 if(!active) return <Outlet/>;
 const selected=patientTab(pathname);
 const title=pathname==='/services'?'All services':pathname==='/me'?'Me':serviceGroups.flatMap(g=>g.items).find(i=>pathname===i.to)?.title || (pathname.startsWith('/womens-health')?"Women's Health":'Your care');
 const live=/\/live$/.test(pathname);
 return <AppContext.Provider value={true}><div className="patient-app min-h-svh bg-background text-foreground">
 {!live && <header className="patient-app-header sticky top-0 z-40 flex items-center justify-between border-b border-border/50 bg-background/95 backdrop-blur-xl px-4 py-2">
 <div className="flex items-center gap-2">{pathname!='/user-dashboard' && <Link to={selected==='Pharmacy'?'/my-prescriptions':selected==='Consult'?'/book-appointment':'/user-dashboard'} aria-label="Back to main screen" className="p-2"><ArrowLeft className="h-5 w-5"/></Link>}<Logo compact/><span className="text-sm font-bold tracking-tight">PrescriblyCare</span>{pathname!='/user-dashboard' && <span className="sr-only">{title}</span>}</div><div className="flex items-center gap-2"><ThemeToggle/><NotificationBell size="sm"/><Link to="/me" aria-label="My account" className="rounded-full bg-primary/10 p-2 text-primary"><CircleUserRound className="h-5 w-5"/></Link></div></header>}
 <div className={live?'patient-app-content':'patient-app-content pb-24'}><Outlet/></div>
 {!live && <nav aria-label="Patient app navigation" className="patient-bottom-nav fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 border-t border-border/60 bg-background/95 backdrop-blur-xl pt-2">
 {[{title:'Home',icon:Home,to:'/user-dashboard'},{title:'Consult',icon:Stethoscope,to:'/book-appointment'},{title:'Pharmacy',icon:Pill,to:'/my-prescriptions'},{title:'Me',icon:CircleUserRound,to:'/me'}].map(t=><Link key={t.title} to={t.to} aria-current={selected===t.title?'page':undefined} className={`flex flex-col items-center gap-1 py-2 text-[11px] font-semibold ${selected===t.title?'text-primary':'text-muted-foreground'}`}><span className={`rounded-2xl px-5 py-1 ${selected===t.title?'bg-primary/10':''}`}><t.icon className="h-[19px] w-[19px]" strokeWidth={selected===t.title?2.4:1.8}/></span>{t.title}</Link>)}
 </nav>}
 </div></AppContext.Provider>;
}
