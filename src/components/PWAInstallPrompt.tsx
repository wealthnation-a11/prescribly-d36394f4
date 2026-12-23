import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { X, Download } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useInstalledApp } from '@/hooks/useInstalledApp';
import { Logo } from '@/components/Logo';
interface BeforeInstallPromptEvent extends Event { prompt:()=>Promise<void>; userChoice:Promise<{outcome:'accepted'|'dismissed'}>; }
export const PWAInstallPrompt=()=>{
 const [prompt,setPrompt]=useState<BeforeInstallPromptEvent|null>(null);const [show,setShow]=useState(false);const [ios,setIos]=useState(false);const installed=useInstalledApp();const {toast}=useToast();
 useEffect(()=>{
  setIos(/iPad|iPhone|iPod/.test(navigator.userAgent));
  const mobile=matchMedia('(max-width: 767px)');
  const dismissed=Number(localStorage.getItem('pwa-install-dismissed')||0);
  const eligible=()=>mobile.matches && Date.now()-dismissed>3*86400000;
  const timer=setTimeout(()=>setShow(eligible()),5000);
  const handler=(e:Event)=>{e.preventDefault();setPrompt(e as BeforeInstallPromptEvent);setShow(eligible());};
  const resize=()=>setShow(eligible());const done=()=>setShow(false);
  window.addEventListener('beforeinstallprompt',handler);window.addEventListener('appinstalled',done);mobile.addEventListener('change',resize);
  return()=>{clearTimeout(timer);window.removeEventListener('beforeinstallprompt',handler);window.removeEventListener('appinstalled',done);mobile.removeEventListener('change',resize);};
 },[]);
 const dismiss=()=>{setShow(false);localStorage.setItem('pwa-install-dismissed',String(Date.now()));};
 const install=async()=>{
  if(prompt){await prompt.prompt();const {outcome}=await prompt.userChoice;if(outcome==='accepted'){toast({title:'PrescriblyCare is ready',description:'Open the PrescriblyCare icon on your home screen.'});}setPrompt(null);dismiss();return;}
  toast({title:'Add PrescriblyCare to your phone',description:ios?"In Safari, tap Share, then Add to Home Screen and Add.":"Open your browser menu and choose Install app or Add to Home Screen. Availability depends on your browser.",duration:10000});dismiss();
 };
 if(!show||installed)return null;
 return <div className="fixed bottom-4 left-3 right-3 z-50 md:hidden"><Card className="border-primary/20 shadow-lg rounded-2xl"><CardContent className="p-4 flex gap-3 items-start"><Logo compact/><div className="flex-1"><h3 className="text-sm font-bold">Your care, one tap away</h3><p className="text-xs text-muted-foreground mt-1 mb-3">Install PrescriblyCare for the full patient app experience.</p><Button size="sm" className="rounded-xl" onClick={install}><Download className="h-3.5 w-3.5 mr-2"/>{prompt?'Install app':'Show me how'}</Button></div><Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Dismiss install reminder" onClick={dismiss}><X className="h-4 w-4"/></Button></CardContent></Card></div>;
};
