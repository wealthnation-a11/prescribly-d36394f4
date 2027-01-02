import { Link } from 'react-router-dom';
import { Stethoscope, ArrowUpRight, Droplets, Footprints, Moon, ChevronRight, HeartPulse, CalendarDays } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { useUserDashboardStats } from '@/hooks/useUserDashboardStats';
import { useRealtimeAppointments } from '@/hooks/useRealtimeAppointments';
import { quickServices } from './services';
import PromoCarousel from './PromoCarousel';
import { PhoneAlertsBanner } from '@/components/PhoneAlertsBanner';
import WellnessReports from './WellnessReports';
import HomeVisitTracker from '@/components/HomeVisitTracker';
import EnhancedRecentActivity from '@/components/EnhancedRecentActivity';
import PreviousDoctorPrompt from '@/components/care/PreviousDoctorPrompt';
export default function PatientHome() {
  const { userProfile } = useAuth();
  const { stats, loading, error } = useUserDashboardStats();
  useRealtimeAppointments('patient');
  const next = stats.nextAppointment;
  const greeting = new Date().getHours() < 12 ? 'Good morning' : new Date().getHours() < 17 ? 'Good afternoon' : 'Good evening';
  const destination = next?.source === 'consultation' ? `/consultation/${next.id}/live` : next?.status === 'approved' ? '/chat' : '/book-appointment';
  return <main className="patient-home mx-auto max-w-2xl px-4 py-5 space-y-6">
    <section className="flex items-center justify-between"><div><p className="text-sm text-muted-foreground">{greeting}, {userProfile?.first_name || 'there'}</p><h1 className="mt-1 text-[21px] leading-tight font-bold tracking-tight">A little care. A better day.</h1></div><span className="rounded-full bg-primary/10 p-2 text-primary"><HeartPulse className="h-5 w-5"/></span></section>
    <section className="patient-care-card relative overflow-hidden rounded-2xl p-4"><div className="relative z-10 max-w-[78%]"><p className="text-[10px] font-bold tracking-[.18em] uppercase opacity-75">Your doctor, closer</p><h2 className="text-lg font-bold leading-tight mt-1">Feel better.<br/>Let's talk.</h2><p className="text-[11px] mt-1.5 opacity-80 leading-snug">Care that fits your life, through video, voice or chat.</p><Button asChild className="mt-3 h-8 px-3 bg-primary-foreground text-primary hover:bg-primary-foreground/90 rounded-xl text-xs"><Link to="/consultation">Consult a doctor<ArrowUpRight className="h-3.5 w-3.5 ml-1.5"/></Link></Button></div><div className="patient-care-art" aria-hidden="true"><Stethoscope strokeWidth={1.3}/></div></section>
    <section aria-labelledby="quick-services-title"><div className="flex items-center justify-between mb-4"><h2 id="quick-services-title" className="font-bold text-base">Quick services</h2><Link className="text-xs font-semibold text-primary flex items-center gap-1" to="/services">View all<ChevronRight className="h-3 w-3"/></Link></div><div className="grid grid-cols-3 gap-x-3 gap-y-4">{quickServices.map((s,i) => <Link key={s.title} to={s.to} className={`service-tile service-category-${i % 4}`}><span className="service-icon"><s.icon className="h-5 w-5" strokeWidth={1.8}/></span><span>{s.title}</span></Link>)}</div></section>
    <PromoCarousel/>
    <PreviousDoctorPrompt/>
    {(loading || error || next) && <section aria-label="Your next appointment" className="rounded-2xl border bg-card p-4 flex gap-3"><span className="rounded-xl bg-primary/10 p-2.5 h-fit text-primary"><CalendarDays className="h-5 w-5"/></span><div className="flex-1"><h2 className="font-semibold text-sm">Your next appointment</h2>{loading ? <p className="text-xs text-muted-foreground mt-1">Checking your appointments...</p> : error ? <p className="text-xs text-muted-foreground mt-1">Your appointments couldn't load. Other services are still available.</p> : next && <><p className="text-sm mt-1">{next.doctorName || 'Your doctor'}</p><p className="text-xs text-muted-foreground mt-1">{new Date(next.appointmentDate).toLocaleString([], { month:'short', day:'numeric', hour:'numeric', minute:'2-digit' })} · {next.status}</p><Link className="text-xs text-primary font-semibold inline-block mt-2" to={destination}>Open appointment</Link></>}</div></section>}
    <WellnessReports/>

    
    <PhoneAlertsBanner/>
    <HomeVisitTracker/>
    <section><h2 className="font-bold text-base mb-3">Recent activity</h2><EnhancedRecentActivity/></section>
  </main>;
}
