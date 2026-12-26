import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { useQueryClient } from '@tanstack/react-query';
import { activateInAppAudio, areBrowserNotificationsEnabled, playInAppAlertChime } from '@/hooks/usePushNotifications';
import { Button } from '@/components/ui/button';
import { BellRing, X } from 'lucide-react';

type InAppAlert = {
  id: string;
  title: string;
  description: string;
  href?: string;
};

const showBrowserNotification = (title: string, body: string) => {
  if (!areBrowserNotificationsEnabled()) return;
  try {
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
    });
  } catch {
    // The in-app banner remains available if a system notification cannot be shown.
  }
};

export const RealtimeNotifications = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeAlert, setActiveAlert] = useState<InAppAlert | null>(null);
  const seenAlerts = useRef(new Map<string, number>());

  const showInAppAlert = useCallback((key: string, title: string, description: string, href?: string, variant?: 'default' | 'destructive') => {
    const now = Date.now();
    const lastShown = seenAlerts.current.get(key);
    if (lastShown && now - lastShown < 30000) return;
    seenAlerts.current.set(key, now);
    for (const [seenKey, timestamp] of seenAlerts.current) {
      if (now - timestamp > 120000) seenAlerts.current.delete(seenKey);
    }

    setActiveAlert({ id: `${key}-${now}`, title, description, href });
    toast({ title, description, variant, duration: 10000 });
    playInAppAlertChime();
    showBrowserNotification(title, description);
  }, [toast]);

  useEffect(() => {
    const unlockAudio = () => {
      void activateInAppAudio();
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return;

    const messagesChannel = supabase
      .channel(`user-message-notifications-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'chats',
        filter: `recipient_id=eq.${user.id}`,
      }, (payload) => {
        const message = payload.new as any;
        if (message.sender_id !== user.id) {
          showInAppAlert(`chat:${message.id}`, 'New Message', 'You have received a new message.');
          queryClient.invalidateQueries({ queryKey: ['messages'] });
        }
      })
      .subscribe();

    const notificationsChannel = supabase
      .channel(`user-notifications-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, (payload) => {
        const notification = payload.new as any;
        const destructiveTypes = ['appointment_cancelled'];
        const variant = destructiveTypes.includes(notification.type) ? 'destructive' as const : undefined;
        showInAppAlert(
          `notification:${notification.id}`,
          notification.title || 'PrescriblyCare',
          notification.message || 'You have a new update.',
          undefined,
          variant
        );

        if (notification.type?.startsWith('appointment')) {
          queryClient.invalidateQueries({ queryKey: ['appointments'] });
          queryClient.invalidateQueries({ queryKey: ['today-appointments'] });
          queryClient.invalidateQueries({ queryKey: ['pending-appointments'] });
        }
        if (notification.type === 'home_visit_request') {
          queryClient.invalidateQueries({ queryKey: ['home-visits'] });
        }
        queryClient.invalidateQueries({ queryKey: ['notification-count'] });
      })
      .subscribe();

    const doctorAppointmentsChannel = supabase
      .channel(`doctor-appointment-changes-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'appointments',
        filter: `doctor_id=eq.${user.id}`,
      }, () => {
        queryClient.invalidateQueries({ queryKey: ['appointments'] });
        queryClient.invalidateQueries({ queryKey: ['today-appointments'] });
        queryClient.invalidateQueries({ queryKey: ['pending-appointments'] });
      })
      .subscribe();

    const patientAppointmentsChannel = supabase
      .channel(`patient-appointment-alerts-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'appointments',
        filter: `patient_id=eq.${user.id}`,
      }, (payload) => {
        const appointment = payload.new as any;
        const alertCopy: Record<string, string> = {
          approved: 'Your appointment has been approved.',
          rejected: 'Your appointment request could not be approved.',
          cancelled: 'Your appointment was cancelled.',
          completed: 'Your appointment is marked complete.',
        };
        const description = alertCopy[appointment.status];
        if (description) showInAppAlert(`appointment:${appointment.id}:${appointment.status}`, 'Appointment Update', description, '/book-appointment');
        queryClient.invalidateQueries({ queryKey: ['user-appointments'] });
        queryClient.invalidateQueries({ queryKey: ['patient-diagnostics'] });
      })
      .subscribe();

    const patientConsultationsChannel = supabase
      .channel(`patient-consultation-alerts-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'consultation_sessions',
        filter: `patient_id=eq.${user.id}`,
      }, (payload) => {
        const session = payload.new as any;
        const alertCopy: Record<string, string> = {
          waiting: 'Your consultation request is in the waiting room.',
          paid: 'Payment is confirmed. Your consultation is ready.',
          active: 'Your doctor has joined your consultation.',
          completed: 'Your consultation is complete.',
          cancelled: 'Your consultation was cancelled.',
        };
        const description = alertCopy[session.status];
        if (description) {
          showInAppAlert(
            `consultation:${session.id}:${session.status}`,
            'Consultation Update',
            description,
            `/consultation/${session.id}/live`
          );
        }
        queryClient.invalidateQueries({ queryKey: ['user-appointments'] });
        queryClient.invalidateQueries({ queryKey: ['patient-diagnostics'] });
      })
      .subscribe();

    const pendingPrescriptionsChannel = supabase
      .channel(`pending-prescription-notifications-${user.id}-${crypto.randomUUID()}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'pending_drug_approvals',
      }, () => {
        showInAppAlert('pending-prescription-review', 'New Prescription Review', 'A new prescription requires review.');
        queryClient.invalidateQueries({ queryKey: ['pending-prescriptions'] });
      })
      .subscribe();

    return () => {
      supabase.removeChannel(messagesChannel);
      supabase.removeChannel(notificationsChannel);
      supabase.removeChannel(doctorAppointmentsChannel);
      supabase.removeChannel(patientAppointmentsChannel);
      supabase.removeChannel(patientConsultationsChannel);
      supabase.removeChannel(pendingPrescriptionsChannel);
    };
  }, [user?.id, toast, queryClient, showInAppAlert]);

  if (!activeAlert) return null;

  return (
    <div className="fixed inset-x-4 top-20 z-[100] mx-auto max-w-2xl" aria-live="polite">
      <div key={activeAlert.id} role="status" className="flex items-start gap-3 rounded-md border border-primary/30 bg-background p-4 text-foreground shadow-lg">
        <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{activeAlert.title}</p>
          <p className="mt-1 text-sm text-muted-foreground">{activeAlert.description}</p>
        </div>
        {activeAlert.href && (
          <Button asChild size="sm" variant="outline" className="shrink-0">
            <Link to={activeAlert.href}>Open</Link>
          </Button>
        )}
        <Button
          type="button"
          size="icon"
          variant="ghost"
          className="-mr-2 -mt-2 shrink-0"
          aria-label="Dismiss alert"
          onClick={() => setActiveAlert(null)}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default RealtimeNotifications;
