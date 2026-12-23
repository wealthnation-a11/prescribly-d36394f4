import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useInstalledApp } from '@/hooks/useInstalledApp';
import { useAuth } from '@/contexts/AuthContext';
import { shouldShowWalkthrough } from '@/lib/patientApp';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
const IntroArtwork=lazy(()=>import('./IntroArtwork'));
const SEEN='prescribly_seen_walkthrough';
const slides=[
  {eyebrow:'CARE, WITHOUT THE DISTANCE',title:'Your doctor.\nIn your pocket.',text:'Connect with a doctor through video, voice or chat. Feel heard, wherever life takes you.'},
  {eyebrow:'FROM PRESCRIPTION TO YOUR DOOR',title:'Your meds.\nOne less worry.',text:'Find partner pharmacies, order your prescribed medicines and follow your delivery.'},
  {eyebrow:'UNDERSTAND YOUR HEALTH',title:'Less uncertainty.\nMore clarity.',text:'Keep your lab reports close and explore scan interpretations to support your care.'},
  {eyebrow:'SMALL STEPS, BIG DIFFERENCES',title:'Feel good.\nDo good, too.',text:'Build healthy habits and join our ambassador community. Earn ₦500 for each qualifying referred consultation.'},
];
function readSeen(){try{return localStorage.getItem(SEEN)==='1';}catch{return false;}}
export default function PatientIntro(){
 const installed=useInstalledApp();const {user,loading,userProfile}=useAuth();const {pathname}=useLocation();
 const [seen,setSeen]=useState(readSeen);const [index,setIndex]=useState(0);const [start,setStart]=useState<number|null>(null);const [reduced,setReduced]=useState(false);
 useEffect(()=>{setReduced(matchMedia('(prefers-reduced-motion: reduce)').matches);},[]);
 const allowed=['/','/login','/register','/dashboard','/user-dashboard'].includes(pathname);
 if(!allowed || !installed || loading) return null;
 if(user && pathname==='/') return <Navigate to={['patient','user'].includes(userProfile?.role)?'/user-dashboard':'/dashboard'} replace/>;
 if(!shouldShowWalkthrough(installed,Boolean(user),seen,matchMedia('(max-width: 767px)').matches)) {return !user && pathname==='/'?<Navigate to="/login" replace/>:null;}
 const finish=()=>{try{localStorage.setItem(SEEN,'1');}catch{}setSeen(true);};
 const slide=slides[index];
 return <section className="patient-intro fixed inset-0 z-[100] overflow-y-auto" aria-label="Welcome to PrescriblyCare"><div className="mx-auto max-w-lg min-h-svh flex flex-col px-6 py-5">
 <div className="flex items-center justify-between"><Logo compact priority/><span className="text-xs font-medium text-muted-foreground">{index+1} of 4</span><button onClick={finish} className="text-sm font-semibold text-primary p-2">Skip</button></div>
 <div className="intro-art-stage flex-1 min-h-[250px] max-h-[430px] relative mt-4" onTouchStart={e=>setStart(e.touches[0].clientX)} onTouchEnd={e=>{if(start===null)return;const delta=e.changedTouches[0].clientX-start;if(Math.abs(delta)>45)setIndex(i=>Math.max(0,Math.min(3,i+(delta<0?1:-1))));setStart(null);}}><div className="intro-halo"/><Suspense fallback={<div className="intro-art-fallback" aria-hidden="true">+</div>}><IntroArtwork index={index} reduced={reduced}/></Suspense></div>
 <div key={index} className="intro-copy text-center pt-5"><p className="text-[10px] tracking-[.18em] font-bold text-primary mb-3">{slide.eyebrow}</p><h1 className="text-4xl font-bold tracking-tight leading-[1.12] whitespace-pre-line">{slide.title}</h1><p className="text-sm leading-relaxed text-muted-foreground mt-4 mx-auto max-w-xs">{slide.text}</p></div>
 <div className="flex justify-center gap-2 my-6">{slides.map((_,i)=><button key={i} aria-label={`Introduction ${i+1}`} aria-current={index===i?'step':undefined} onClick={()=>setIndex(i)} className={`h-2 rounded-full transition-all ${index===i?'w-7 bg-primary':'w-2 bg-primary/20'}`}/>)}</div>
 <div className="space-y-3 pb-4">{index<3?<Button className="w-full rounded-2xl h-12" onClick={()=>setIndex(i=>i+1)}>Continue<ArrowRight className="ml-2 h-4 w-4"/></Button>:<Button asChild className="w-full rounded-2xl h-12"><Link to="/register" onClick={finish}>Get started<ArrowRight className="ml-2 h-4 w-4"/></Link></Button>}<Button asChild variant="ghost" className="w-full rounded-2xl"><Link to="/login" onClick={finish}>Already have an account? Sign in</Link></Button></div>
 </div></section>;
}
