import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
export default function CareLayout({title,subtitle,children}:{title:string;subtitle:string;children:React.ReactNode}) {
 return <main className="mx-auto max-w-2xl px-4 py-5 pb-28 space-y-5"><header className="flex items-center gap-3"><Button variant="outline" size="icon" asChild className="rounded-xl shrink-0"><Link to="/user-dashboard" aria-label="Back to patient home"><ArrowLeft className="h-5 w-5"/></Link></Button><div><h1 className="text-2xl font-bold tracking-tight">{title}</h1><p className="text-sm text-muted-foreground">{subtitle}</p></div></header>{children}</main>;
}
export function CareError({message,retry}:{message:string;retry?:()=>void}){return <div role="alert" className="rounded-2xl border bg-card p-5 space-y-3"><ShieldCheck className="h-6 w-6 text-primary"/><p className="text-sm">{message}</p>{retry&&<Button variant="outline" onClick={retry}>Try again</Button>}<Button asChild className="ml-2"><Link to="/consultation">Talk to a doctor</Link></Button></div>;}
