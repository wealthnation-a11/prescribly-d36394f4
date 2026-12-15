import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { PhoneIncoming, AlertTriangle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { playInAppAlertChime, activateInAppAudio } from "@/hooks/usePushNotifications";
import { toast } from "sonner";

type Waiting = {
  id: string;
  patient_id: string;
  doctor_id: string | null;
  mode: string | null;
  status: string;
  is_emergency: boolean | null;
  scheduled_at: string | null;
  symptoms: string | null;
};

const isRinging = (s: Waiting, me: string) =>
  ["waiting", "paid"].includes(s.status) && !s.scheduled_at && (!s.doctor_id || s.doctor_id === me);

/**
 * In-app ringer for doctors: rings and shows a banner as soon as a patient
 * enters the waiting room, even when browser notifications are blocked.
 */
export function DoctorIncomingRinger() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [incoming, setIncoming] = useState<Waiting | null>(null);
  const [busy, setBusy] = useState(false);
  const dismissed = useRef<Set<string>>(new Set());

  // Browsers only allow sound after a tap: unlock it on the doctor's first interaction.
  useEffect(() => {
    const unlock = () => void activateInAppAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    return () => window.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const consider = (row: Waiting) => {
      if (!row) return;
      if (isRinging(row, user.id)) {
        if (!dismissed.current.has(row.id)) setIncoming((cur) => cur ?? row);
      } else {
        // Taken by another doctor, cancelled or started.
        setIncoming((cur) => (cur?.id === row.id ? null : cur));
      }
    };

    supabase
      .from("consultation_sessions")
      .select("id,patient_id,doctor_id,mode,status,is_emergency,scheduled_at,symptoms")
      .in("status", ["waiting", "paid"])
      .is("scheduled_at", null)
      .order("created_at", { ascending: false })
      .limit(5)
      .then(({ data }) => (data ?? []).forEach((r) => consider(r as Waiting)));

    const ch = supabase
      .channel(`doctor-ringer-${user.id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "consultation_sessions" }, (p) =>
        consider(p.new as Waiting),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [user?.id]);

  // Ring until the doctor answers or dismisses.
  useEffect(() => {
    if (!incoming) return;
    playInAppAlertChime();
    if ("vibrate" in navigator) navigator.vibrate?.([300, 150, 300]);
    const t = setInterval(() => playInAppAlertChime(), 2500);
    return () => clearInterval(t);
  }, [incoming]);

  if (!incoming || !user || location.pathname.includes("/live")) return null;

  const accept = async () => {
    setBusy(true);
    if (!incoming.doctor_id) {
      const { data, error } = await supabase
        .from("consultation_sessions")
        .update({ doctor_id: user.id })
        .eq("id", incoming.id)
        .is("doctor_id", null)
        .select("id");
      if (error || !data?.length) {
        setBusy(false);
        toast.error("Another doctor has already accepted this patient.");
        dismissed.current.add(incoming.id);
        setIncoming(null);
        return;
      }
    }
    const id = incoming.id;
    setBusy(false);
    setIncoming(null);
    navigate(`/consultation/${id}/live`);
  };

  const dismiss = () => {
    dismissed.current.add(incoming.id);
    setIncoming(null);
  };

  return (
    <div className="fixed inset-x-0 top-0 z-[90] p-3 sm:p-4 pointer-events-none" role="alertdialog" aria-label="Patient waiting">
      <div className="pointer-events-auto mx-auto max-w-md rounded-2xl border border-primary/30 bg-background shadow-2xl p-4 animate-in slide-in-from-top-4">
        <div className="flex items-start gap-3">
          <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <span className="absolute inset-0 rounded-full bg-primary/40 animate-ping" />
            <PhoneIncoming className="relative h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold text-foreground flex items-center gap-2">
              Patient waiting
              {incoming.is_emergency && (
                <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-[11px] font-medium text-destructive">
                  <AlertTriangle className="h-3 w-3" /> Urgent
                </span>
              )}
            </p>
            <p className="text-xs text-muted-foreground capitalize">
              {incoming.mode ?? "chat"} consultation{incoming.doctor_id ? " · asked for you" : ""}
            </p>
            {incoming.symptoms && <p className="mt-1 text-sm text-foreground/80 line-clamp-2">{incoming.symptoms}</p>}
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <Button className="flex-1" onClick={accept} disabled={busy}>
            {busy ? "Joining…" : "Accept & join"}
          </Button>
          <Button variant="outline" onClick={dismiss} disabled={busy}>
            Not now
          </Button>
        </div>
      </div>
    </div>
  );
}

export default DoctorIncomingRinger;
