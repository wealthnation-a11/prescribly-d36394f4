import { useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { CalendarClock, MessageSquare, Phone, Video, Building2, Home, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { APPOINTMENT_COLUMNS, localDateKey, normalizeAppointment } from "@/lib/appointments";

type Item = {
  key: string;
  kind: "session" | "appointment";
  id: string;
  patient_id: string;
  name: string;
  type: string;
  mode: string;
  time: string;
  status: string;
  unassigned: boolean;
  urgent: boolean;
};

const ICONS: Record<string, any> = { video: Video, voice: Phone, chat: MessageSquare, clinic: Building2, home_service: Home };
const timeLabel = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Today's appointments and live consultation requests, with one-tap join. */
export function TodaySchedule() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["doctor-today-schedule", user?.id],
    enabled: !!user?.id,
    refetchInterval: 20000,
    queryFn: async (): Promise<Item[]> => {
      const today = localDateKey();
      const dayStart = new Date(); dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(); dayEnd.setHours(23, 59, 59, 999);
      const [appts, sessions] = await Promise.all([
        supabase.from("appointments").select(APPOINTMENT_COLUMNS).eq("doctor_id", user!.id)
          .eq("scheduled_date", today).neq("status", "cancelled").order("scheduled_time").limit(100),
        supabase.from("consultation_sessions")
          .select("id, patient_id, doctor_id, mode, status, is_emergency, scheduled_at, created_at")
          .or(`doctor_id.eq.${user!.id},doctor_id.is.null`)
          .in("status", ["waiting", "paid", "active", "scheduled"])
          .order("created_at", { ascending: false }).limit(100),
      ]);
      if (appts.error) throw appts.error;
      if (sessions.error) throw sessions.error;

      const live = (sessions.data ?? []).filter((s: any) => {
        if (!s.scheduled_at) return true; // waiting now
        const t = new Date(s.scheduled_at).getTime();
        return t >= dayStart.getTime() && t <= dayEnd.getTime();
      });
      const ids = Array.from(new Set([...(appts.data ?? []), ...live].map((r: any) => r.patient_id).filter(Boolean)));
      const { data: profiles } = ids.length
        ? await supabase.from("profiles").select("user_id, first_name, last_name").in("user_id", ids)
        : { data: [] as any[] };
      const nameOf = (id: string) => {
        const p = (profiles ?? []).find((x: any) => x.user_id === id);
        return `${p?.first_name ?? ""} ${p?.last_name ?? ""}`.trim() || "Patient";
      };

      const list: Item[] = [
        ...live.map((s: any) => ({
          key: `s-${s.id}`, kind: "session" as const, id: s.id, patient_id: s.patient_id, name: nameOf(s.patient_id),
          type: `${s.mode ?? "chat"} consultation`, mode: s.mode ?? "chat",
          time: s.scheduled_at ?? s.created_at, status: s.scheduled_at && s.status !== "active" ? "scheduled" : s.status,
          unassigned: !s.doctor_id, urgent: !!s.is_emergency,
        })),
        ...(appts.data ?? []).map((r: any) => {
          const a = normalizeAppointment(r);
          return {
            key: `a-${a.id}`, kind: "appointment" as const, id: a.id, patient_id: a.patient_id, name: nameOf(a.patient_id),
            type: `${String(a.appointment_type ?? "clinic").replace("_", " ")} appointment`, mode: a.appointment_type ?? "clinic",
            time: a.scheduled_time, status: a.status, unassigned: false, urgent: false,
          };
        }),
      ];
      return list.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());
    },
  });

  const join = useMutation({
    mutationFn: async (item: Item) => {
      if (item.unassigned) {
        const { data, error } = await supabase.from("consultation_sessions")
          .update({ doctor_id: user!.id }).eq("id", item.id).is("doctor_id", null).select("id");
        if (error || !data?.length) throw new Error("taken");
      }
      return item.id;
    },
    onSuccess: (id) => {
      qc.invalidateQueries({ queryKey: ["doctor-today-schedule"] });
      qc.invalidateQueries({ queryKey: ["doctor-consultations"] });
      navigate(`/consultation/${id}/live`);
    },
    onError: () => toast.error("Another doctor has already accepted this patient."),
  });

  return (
    <Card className="border-0 shadow-lg">
      <CardHeader className="pb-3 flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
          <CalendarClock className="w-5 h-5 text-primary" /> Today's appointments
          <Badge variant="secondary">{items.length}</Badge>
        </CardTitle>
        <Button asChild variant="ghost" size="sm"><Link to="/doctor/appointments">View all</Link></Button>
      </CardHeader>
      <CardContent className="space-y-2">
        {isLoading && <p className="text-sm text-muted-foreground">Loading today's schedule…</p>}
        {!isLoading && items.length === 0 && (
          <p className="text-sm text-muted-foreground py-4 text-center">Nothing scheduled today and no patient is waiting.</p>
        )}
        {items.map((it) => {
          const Icon = ICONS[it.mode] ?? CalendarClock;
          return (
            <div key={it.key} className="flex items-center gap-3 rounded-xl border bg-card p-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-medium truncate flex items-center gap-2">
                  {it.name}
                  {it.urgent && <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" aria-label="Urgent" />}
                </p>
                <p className="text-xs text-muted-foreground capitalize truncate">
                  {it.type} · {it.status === "waiting" || it.status === "paid" ? "waiting now" : timeLabel(it.time)}
                </p>
              </div>
              <Badge variant="outline" className="capitalize hidden sm:inline-flex">{it.unassigned ? "new request" : it.status}</Badge>
              {it.kind === "session" ? (
                <Button size="sm" disabled={join.isPending} onClick={() => join.mutate(it)}>
                  {it.unassigned ? "Accept" : "Join"}
                </Button>
              ) : (
                <Button size="sm" variant="outline" asChild><Link to="/doctor/appointments">Open</Link></Button>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}

export default TodaySchedule;
