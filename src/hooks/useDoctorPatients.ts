import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { APPOINTMENT_COLUMNS, appointmentDateTime } from "@/lib/appointments";

export interface DoctorPatient {
  patient_id: string;
  first_name: string;
  last_name: string;
  name: string;
  avatar_url: string | null;
  gender: string | null;
  date_of_birth: string | null;
  phone: string | null;
  email: string | null;
  visits: number;
  completed: number;
  last_seen: string;
  last_type: string;
  last_session_id: string | null;
  last_appointment_id: string | null;
}

/**
 * Every patient this doctor has seen or is booked to see, from both live
 * consultations and appointments, in any status.
 */
export function useDoctorPatients() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["doctor-patients-directory", user?.id],
    enabled: !!user?.id,
    queryFn: async (): Promise<DoctorPatient[]> => {
      const [sessions, appts] = await Promise.all([
        supabase
          .from("consultation_sessions")
          .select("id, patient_id, status, mode, created_at, started_at, scheduled_at")
          .eq("doctor_id", user!.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .limit(1000),
        supabase
          .from("appointments")
          .select(APPOINTMENT_COLUMNS)
          .eq("doctor_id", user!.id)
          .order("created_at", { ascending: false })
          .order("id", { ascending: true })
          .limit(1000),
      ]);
      if (sessions.error) throw sessions.error;
      if (appts.error) throw appts.error;

      const map = new Map<string, DoctorPatient>();
      const touch = (pid: string | null, when: string, type: string, done: boolean, ids: { session?: string; appointment?: string }) => {
        if (!pid) return;
        const cur = map.get(pid) ?? {
          patient_id: pid, first_name: "", last_name: "", name: "Patient", avatar_url: null, gender: null,
          date_of_birth: null, phone: null, email: null, visits: 0, completed: 0,
          last_seen: when, last_type: type, last_session_id: null, last_appointment_id: null,
        };
        cur.visits += 1;
        if (done) cur.completed += 1;
        if (new Date(when).getTime() >= new Date(cur.last_seen).getTime()) {
          cur.last_seen = when;
          cur.last_type = type;
        }
        if (ids.session && !cur.last_session_id) cur.last_session_id = ids.session;
        if (ids.appointment && !cur.last_appointment_id) cur.last_appointment_id = ids.appointment;
        map.set(pid, cur);
      };
      (sessions.data ?? []).forEach((s: any) =>
        touch(s.patient_id, s.started_at ?? s.scheduled_at ?? s.created_at, `${s.mode ?? "chat"} consultation`, s.status === "completed", { session: s.id }),
      );
      (appts.data ?? []).forEach((a: any) =>
        touch(a.patient_id, appointmentDateTime(a), `${String(a.appointment_type ?? "clinic").replace("_", " ")} appointment`, a.status === "completed", { appointment: a.id }),
      );

      const ids = Array.from(map.keys());
      if (ids.length) {
        const { data: profiles } = await supabase
          .from("profiles")
          .select("user_id, first_name, last_name, avatar_url, gender, date_of_birth, phone, email")
          .in("user_id", ids);
        (profiles ?? []).forEach((p: any) => {
          const cur = map.get(p.user_id);
          if (!cur) return;
          Object.assign(cur, {
            first_name: p.first_name ?? "", last_name: p.last_name ?? "",
            name: `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || "Patient",
            avatar_url: p.avatar_url, gender: p.gender, date_of_birth: p.date_of_birth, phone: p.phone, email: p.email,
          });
        });
      }
      return Array.from(map.values()).sort((a, b) => new Date(b.last_seen).getTime() - new Date(a.last_seen).getTime());
    },
  });
}
