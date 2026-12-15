import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { retryAsync } from '@/lib/retry';

type DashboardAppointmentStatus = 'approved' | 'pending' | 'scheduled' | 'waiting' | 'paid' | 'active';

export interface UserDashboardStats {
  totalConsultations: number;
  nextAppointment: {
    id: string;
    doctorName: string;
    appointmentDate: string;
    status: DashboardAppointmentStatus;
    source: 'appointment' | 'consultation';
    notes?: string;
  } | null;
}

const localDateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const parseAppointmentDateTime = (dateValue?: string | null, timeValue?: string | null) => {
  if (timeValue) {
    const fullDate = new Date(timeValue);
    if (!Number.isNaN(fullDate.getTime()) && /\d{4}-\d{2}-\d{2}[T ]/.test(timeValue)) {
      return fullDate;
    }
  }

  if (!dateValue) return null;
  const date = new Date(`${dateValue}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  if (!timeValue) return date;

  const match = timeValue.trim().match(/^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (match) {
    let hours = Number(match[1]);
    const minutes = Number(match[2] || 0);
    const seconds = Number(match[3] || 0);
    const period = match[4]?.toUpperCase();
    if (period === 'PM' && hours < 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    date.setHours(hours, minutes, seconds, 0);
    return date;
  }

  const fallback = new Date(`${dateValue}T${timeValue}`);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
};

export const useUserDashboardStats = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState<UserDashboardStats>({
    totalConsultations: 0,
    nextAppointment: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const hasLoadedRef = useRef(false);

  const loadStats = async (userId: string): Promise<UserDashboardStats> => {
    const now = new Date();

    const [appointmentCountResult, sessionCountResult] = await Promise.all([
      supabase
        .from('appointments')
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', userId)
        .eq('status', 'completed'),
      supabase
        .from('consultation_sessions')
        .select('id', { count: 'exact', head: true })
        .eq('patient_id', userId)
        .eq('status', 'completed'),
    ]);

    if (appointmentCountResult.error) throw appointmentCountResult.error;
    if (sessionCountResult.error) throw sessionCountResult.error;

    const today = localDateKey(now);
    const [appointmentResult, sessionResult] = await Promise.all([
      supabase
        .from('appointments')
        .select('id, doctor_id, status, scheduled_date, scheduled_time, notes')
        .eq('patient_id', userId)
        .in('status', ['approved', 'pending'])
        .gte('scheduled_date', today)
        .order('scheduled_date', { ascending: true })
        .limit(20),
      supabase
        .from('consultation_sessions')
        .select('id, doctor_id, status, scheduled_at, created_at')
        .eq('patient_id', userId)
        .in('status', ['scheduled', 'waiting', 'paid', 'active'])
        .order('created_at', { ascending: false })
        .limit(20),
    ]);

    if (appointmentResult.error) throw appointmentResult.error;
    if (sessionResult.error) throw sessionResult.error;

    const appointmentCandidates = (appointmentResult.data || []).flatMap((appointment) => {
      const scheduledAt = parseAppointmentDateTime(appointment.scheduled_date, appointment.scheduled_time);
      if (!scheduledAt || scheduledAt < now) return [];
      return [{
        id: appointment.id,
        doctorId: appointment.doctor_id,
        status: appointment.status as DashboardAppointmentStatus,
        appointmentDate: scheduledAt.toISOString(),
        source: 'appointment' as const,
        notes: appointment.notes || undefined,
      }];
    });

    const sessionCandidates = (sessionResult.data || []).flatMap((session) => {
      const status = session.status as DashboardAppointmentStatus;
      const isCurrentSession = ['waiting', 'paid', 'active'].includes(status);
      const scheduledAt = session.scheduled_at ? new Date(session.scheduled_at) : null;
      if (status === 'scheduled' && (!scheduledAt || scheduledAt < now)) return [];
      if (!isCurrentSession && (!scheduledAt || scheduledAt < now)) return [];
      return [{
        id: session.id,
        doctorId: session.doctor_id,
        status,
        appointmentDate: scheduledAt && scheduledAt > now ? scheduledAt.toISOString() : now.toISOString(),
        source: 'consultation' as const,
        notes: undefined,
      }];
    });

    const candidates = [...appointmentCandidates, ...sessionCandidates].sort((a, b) => {
      const aIsLive = a.source === 'consultation' && ['waiting', 'paid', 'active'].includes(a.status);
      const bIsLive = b.source === 'consultation' && ['waiting', 'paid', 'active'].includes(b.status);
      if (aIsLive !== bIsLive) return aIsLive ? -1 : 1;
      return new Date(a.appointmentDate).getTime() - new Date(b.appointmentDate).getTime();
    });

    let nextAppointment: UserDashboardStats['nextAppointment'] = null;
    const next = candidates[0];
    if (next) {
      const { data: doctorProfile } = next.doctorId
        ? await supabase
            .from('profiles')
            .select('first_name, last_name')
            .eq('user_id', next.doctorId)
            .maybeSingle()
        : { data: null };

      const fullName = [doctorProfile?.first_name, doctorProfile?.last_name].filter(Boolean).join(' ');
      nextAppointment = {
        id: next.id,
        doctorName: fullName ? `Dr. ${fullName}` : next.doctorId ? 'Doctor' : 'Finding a doctor',
        appointmentDate: next.appointmentDate,
        status: next.status,
        source: next.source,
        notes: next.notes,
      };
    }

    return {
      totalConsultations: (appointmentCountResult.count || 0) + (sessionCountResult.count || 0),
      nextAppointment,
    };
  };

  // A brief connection drop is retried quietly. If it still fails, the last
  // figures stay on screen and the dashboard itself keeps working.
  const fetchStats = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    try {
      if (!hasLoadedRef.current) setLoading(true);
      const next = await retryAsync(() => loadStats(user.id));
      hasLoadedRef.current = true;
      setStats(next);
      setError(null);
    } catch (err) {
      console.error('Error fetching dashboard stats:', err instanceof Error ? err.message : 'request failed');
      if (!hasLoadedRef.current) setError('Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    hasLoadedRef.current = false;
    void fetchStats();

    if (!user?.id) return;
    const channel = supabase
      .channel(`user-dashboard-stats-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'appointments',
        filter: `patient_id=eq.${user.id}`,
      }, () => void fetchStats())
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'consultation_sessions',
        filter: `patient_id=eq.${user.id}`,
      }, () => void fetchStats())
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id]);

  return {
    stats,
    loading,
    error,
    refreshStats: fetchStats,
    refreshConsultations: fetchStats,
  };
};