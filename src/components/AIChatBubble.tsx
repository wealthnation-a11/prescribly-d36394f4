import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
/** One companion: the old assistant opens SOSA rather than maintaining a second chat. */
export default function AIChatBubble(){
 const {user,userProfile}=useAuth(),{pathname}=useLocation();
 if(!user||!['patient','user'].includes(userProfile?.role||'')||['/sosa','/health-passport','/caretrack'].includes(pathname)||pathname.endsWith('/live'))return null;
 return <Link to="/sosa" aria-label="Talk to SOSA" className="fixed right-4 bottom-28 z-40 flex items-center gap-2 rounded-full bg-primary text-primary-foreground px-4 py-3 shadow-lg"><Sparkles className="h-5 w-5"/><span className="text-xs font-bold">SOSA</span></Link>;
}
export { AIChatBubble };
