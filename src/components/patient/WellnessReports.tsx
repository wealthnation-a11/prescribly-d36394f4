import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Droplets, Footprints, Moon, Heart, AlarmClock } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { localDateKey } from '@/lib/appointments';
import { wellnessProgress, type WellnessReport } from '@/lib/wellnessReport';
const tiles = [
  { title: 'Hydration', icon: Droplets, to: '/health-challenges/hydration' },
  { title: 'Steps', icon: Footprints, to: '/health-challenges/steps' },
  { title: 'Sleep', icon: Moon, to: '/health-challenges/sleep' },
  { title: 'Meditation', icon: Heart, to: '/health-challenges/mindfulness' },
  { title: 'Medication', icon: AlarmClock, to: '/health-challenges/medication' },
];
export default function WellnessReports() {
  const { user } = useAuth();
  const today = localDateKey();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['wellness-report', user?.id, today], enabled: !!user,
    refetchInterval: 30000, refetchOnWindowFocus: true, staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_wellness_reports', { p_from: today, p_to: today, p_timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
      if (error) throw error;
      return data?.[0] as WellnessReport | undefined;
    },
  });
  const report = data || { date: today, glasses: 0, water_goal: 8, steps: 0, step_goal: 10000, sleep_hours: 0, meditation_minutes: 0, medication_taken: 0, medication_total: 0 };
  const progress = wellnessProgress(report);
  return <section aria-label="Your daily wellness"><div className="flex justify-between items-center mb-3"><h2 className="font-bold text-base">Your daily wellness</h2><Link to="/health-challenges" className="text-xs text-primary font-semibold">See progress</Link></div><div className="grid grid-cols-2 gap-2.5">{tiles.map((tile, i) => <Link key={tile.title} to={tile.to} className={`wellness-tile service-category-${i % 4} ${i === 4 ? 'col-span-2' : ''}`}><div className="flex items-center gap-2 mb-2"><tile.icon className="h-4 w-4 text-primary"/><h3 className="text-xs font-semibold">{tile.title}</h3></div><p className="text-xs text-muted-foreground">{isLoading ? 'Loading progress…' : isError ? 'Progress unavailable' : progress[i]}</p></Link>)}</div>{isError && <button className="mt-2 text-xs text-primary" onClick={() => refetch()}>Retry wellness reports</button>}</section>;
}
