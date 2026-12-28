import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
/** Capture the actual device time zone, never guess one from a phone number or IP. */
export default function AutomationSetup() {
  const {user,userProfile} = useAuth();
  useEffect(() => {
    if (!user || !['patient','user'].includes(userProfile?.role || '')) return;
    const sync = () => { void supabase.rpc('set_my_automation_timezone',{p_timezone:Intl.DateTimeFormat().resolvedOptions().timeZone}); };
    sync();window.addEventListener('focus',sync);
    return () => window.removeEventListener('focus',sync);
  },[user?.id,userProfile?.role]);
  return null;
}
