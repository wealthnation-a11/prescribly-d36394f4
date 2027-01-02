import { Logo } from "@/components/Logo";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import {
  Mic,
  MicOff,
  Video,
  VideoOff,
  PhoneOff,
  Volume2,
  VolumeX,
  Star,
  Clock,
  ChevronLeft,
  FileText,
} from "lucide-react";
import RealtimeChat from "@/components/consultation/RealtimeChat";
import PrescriptionComposer from "@/components/consultation/PrescriptionComposer";
import { StepTracker } from "@/components/consultation/StepTracker";
import { CT, mmss, CONSULTATION_MINUTES } from "@/components/consultation/consultationTheme";
import { useConsultationCall } from "@/hooks/useConsultationCall";
import ContinueWithDoctor from "@/components/care/ContinueWithDoctor";

interface SessionRow {
  id: string;
  patient_id: string;
  doctor_id: string | null;
  mode: "chat" | "voice" | "video";
  status: string;
  started_at: string | null;
  ends_at: string | null;
}

export default function LiveConsultation() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState<SessionRow | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [doctorName, setDoctorName] = useState("Your doctor");
  const [secondsLeft, setSecondsLeft] = useState(20 * 60);
  const [warned, setWarned] = useState(false);
  const [ended, setEnded] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const endingRef = useRef(false);
  const [rating, setRating] = useState(0);
  const [feedback, setFeedback] = useState("");
  const [minimizedChat, setMinimizedChat] = useState(true);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const remoteAudioRef = useRef<HTMLAudioElement>(null);

  const isPatient = !!session && session.patient_id === userId;
  const isDoctor = !!session && !!userId && session.doctor_id === userId;
  const [rxOpen, setRxOpen] = useState(false);

  const call = useConsultationCall({
    sessionId: sessionId ?? null,
    isCaller: isPatient,
    mode: session?.mode ?? "chat",
    // Wait until we know who the user is, so the right side places the call.
    autoStart: !!session && !!userId && session.mode !== "chat" && !ended,
  });

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const [patientName, setPatientName] = useState("Patient");
  const [reloadKey, setReloadKey] = useState(0);

  // Live session updates: the patient sees the doctor join (and the clock start) without reloading.
  useEffect(() => {
    if (!sessionId) return;
    const ch = supabase
      .channel(`live-session-${sessionId}-${Date.now()}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "consultation_sessions", filter: `id=eq.${sessionId}` },
        () => setReloadKey((k) => k + 1),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    (async () => {
      const { data, error } = await supabase
        .from("consultation_sessions")
        .select("id,patient_id,doctor_id,mode,status,started_at,ends_at")
        .eq("id", sessionId)
        .maybeSingle();
      if (error || !data) {
        toast.error("Consultation not found");
        navigate("/dashboard");
        return;
      }
      let row = data as SessionRow;

      // Guarantee a server-side end time so the 20-minute limit always applies.
      // The clock only starts once a doctor is attached, so a patient waiting
      // in the room does not burn their consultation time.
      // It starts when the doctor opens the room, even if the patient chose them in advance.
      const { data: me } = await supabase.auth.getUser();
      if (row.status !== "completed" && !row.ends_at && row.doctor_id && me.user?.id === row.doctor_id) {
        const startedAt = row.started_at ?? new Date().toISOString();
        const endsAt = new Date(
          new Date(startedAt).getTime() + CONSULTATION_MINUTES * 60 * 1000
        ).toISOString();
        const { data: updated } = await supabase
          .from("consultation_sessions")
          .update({ started_at: startedAt, ends_at: endsAt, status: "active" })
          .eq("id", sessionId)
          .select("id,patient_id,doctor_id,mode,status,started_at,ends_at")
          .maybeSingle();
        row = (updated as SessionRow) ?? { ...row, started_at: startedAt, ends_at: endsAt };
      }

      // Record that the patient really entered the room; the server stamps the time
      // and a doctor cannot close the consultation without it.
      if (row.status !== "completed" && me.user?.id === row.patient_id) {
        await supabase
          .from("consultation_sessions")
          .update({ patient_joined_at: new Date().toISOString() })
          .eq("id", sessionId)
          .is("patient_joined_at", null);
      }

      setSession(row);
      if (row.status === "completed") {
        endingRef.current = true;
        setEnded(true);
        setTimedOut(true);
        setSecondsLeft(0);
      }
      if (row.doctor_id) {
        const { data: prof } = await supabase
          .from("profiles")
          .select("first_name,last_name")
          .eq("user_id", row.doctor_id)
          .maybeSingle();
        if (prof) setDoctorName(`Dr. ${prof.first_name ?? ""} ${prof.last_name ?? ""}`.trim());
      }
      if (row.patient_id) {
        const { data: pat } = await supabase
          .from("profiles")
          .select("first_name,last_name")
          .eq("user_id", row.patient_id)
          .maybeSingle();
        if (pat) setPatientName(`${pat.first_name ?? ""} ${pat.last_name ?? ""}`.trim() || "Patient");
      }
    })();
  }, [sessionId, navigate, reloadKey]);

  // Server-authoritative countdown — always auto-ends at 00:00
  useEffect(() => {
    if (!session?.ends_at || ended) return;
    const endsAtMs = new Date(session.ends_at).getTime();
    const tick = () => {
      const left = Math.floor((endsAtMs - Date.now()) / 1000);
      setSecondsLeft(left);
      if (left <= 300 && left > 0 && !warned) {
        setWarned(true);
        toast.warning("5 minutes remaining in this consultation");
      }
      if (left <= 0) handleEnd("timeout");
    };
    tick();
    const i = setInterval(tick, 1000);
    // Re-sync immediately when the tab/app is resumed (timers are throttled in background)
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearInterval(i);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.ends_at, ended, warned]);

  // If the doctor (or the server) ends the session, follow along.
  useEffect(() => {
    if (!sessionId) return;
    const ch = supabase
      .channel(`consultation-status-${sessionId}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "consultation_sessions",
          filter: `id=eq.${sessionId}`,
        },
        (payload: any) => {
          const row = payload.new as SessionRow;
          // Keep the local session in sync (doctor claim, status, timer).
          setSession((s) => (s ? { ...s, ...row } : s));
          if (row.status === "completed" && !endingRef.current) {
            endingRef.current = true;
            call.hangup();
            setTimedOut(true);
            setEnded(true);
          }
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);


  useEffect(() => {
    if (localVideoRef.current && call.localStream)
      localVideoRef.current.srcObject = call.localStream;
  }, [call.localStream]);

  useEffect(() => {
    if (remoteVideoRef.current && call.remoteStream)
      remoteVideoRef.current.srcObject = call.remoteStream;
    if (remoteAudioRef.current && call.remoteStream)
      remoteAudioRef.current.srcObject = call.remoteStream;
  }, [call.remoteStream]);

  useEffect(() => {
    if (remoteAudioRef.current) remoteAudioRef.current.muted = !call.speakerOn;
  }, [call.speakerOn]);

  const handleEnd = async (reason: "manual" | "timeout" = "manual") => {
    if (endingRef.current) return;
    endingRef.current = true;
    setTimedOut(reason === "timeout");
    setSecondsLeft(0);
    setEnded(true);
    call.hangup();
    if (sessionId) {
      // The end time is recorded by the server; the value sent here only signals the close.
      const { error } = await supabase
        .from("consultation_sessions")
        .update({ status: "completed", ended_at: new Date().toISOString() })
        .eq("id", sessionId);
      if (error) toast.error(error.message || "This consultation could not be closed yet");
    }
  };

  const extend = async () => {
    if (!sessionId || !session?.ends_at) return;
    const next = new Date(new Date(session.ends_at).getTime() + 10 * 60 * 1000).toISOString();
    // The backend only lets the doctor add time, up to 30 minutes in total.
    const { error } = await supabase.from("consultation_sessions").update({ ends_at: next }).eq("id", sessionId);
    if (error) {
      toast.error("This consultation cannot be extended any further.");
      return;
    }
    setSession({ ...session, ends_at: next });
    setWarned(false);
    toast.success("Consultation extended by 10 minutes");
  };

  const submitRating = async () => {
    if (!session?.doctor_id || !userId || !rating) {
      navigate("/consultation/prescription" + (sessionId ? `?session=${sessionId}` : ""));
      return;
    }
    await supabase.from("doctor_reviews").insert({
      doctor_id: session.doctor_id,
      patient_id: userId,
      rating,
      comment: feedback || null,
    } as any);
    toast.success("Thank you for your feedback");
    navigate("/consultation/prescription" + (sessionId ? `?session=${sessionId}` : ""));
  };

  /* --------------- SCREEN 8C: CONSULTATION TIME ENDED --------------- */
  if (ended) {
    return (
      <div className="min-h-screen bg-white flex flex-col">
      <div className="max-w-md w-full mx-auto px-5 pt-3"><Logo compact withLink /></div>
        <div className="flex-1 max-w-md w-full mx-auto px-5 pt-12 text-center">
          <div
            className="w-16 h-16 rounded-full mx-auto flex items-center justify-center"
            style={{ backgroundColor: CT.blueSoft }}
          >
            <Clock className="w-7 h-7" style={{ color: CT.blue }} />
          </div>
          <h1 className="text-2xl font-bold mt-4" style={{ color: CT.navy }}>
            {timedOut ? "Consultation Time Ended" : "Consultation ended"}
          </h1>
          <p className="text-sm mt-2" style={{ color: CT.muted }}>
            {timedOut
              ? `Your ${CONSULTATION_MINUTES}-minute session with ${doctorName} is complete.`
              : `You spoke with ${doctorName}`}
          </p>

          <div
            className="mt-6 rounded-2xl border p-5"
            style={{ borderColor: CT.border, backgroundColor: CT.gray }}
          >
            <p className="text-sm font-semibold mb-3" style={{ color: CT.navy }}>
              How was your consultation?
            </p>
            <div className="flex justify-center gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} onClick={() => setRating(n)} className="active:scale-90 transition">
                  <Star
                    className="w-8 h-8"
                    style={{
                      color: n <= rating ? "#F59E0B" : "#CBD5E1",
                      fill: n <= rating ? "#F59E0B" : "transparent",
                    }}
                  />
                </button>
              ))}
            </div>
            <Textarea
              value={feedback}
              onChange={(e) => setFeedback(e.target.value)}
              placeholder="Share your feedback (optional)"
              className="mt-4 rounded-xl bg-white"
            />
          </div>

          <Button
            className="w-full h-12 rounded-xl mt-6"
            style={{ backgroundColor: CT.blue }}
            onClick={submitRating}
          >
            <FileText className="w-4 h-4 mr-2" /> View prescription
          </Button>
          {isPatient && session?.doctor_id ? (
            <ContinueWithDoctor lastDoctorId={session.doctor_id} lastDoctorName={doctorName} />
          ) : null}
          <Button
            variant="outline"
            className="w-full h-12 rounded-xl mt-3"
            onClick={() => navigate("/consultation")}
          >
            {isPatient ? "Choose a different doctor" : "Book a follow-up consultation"}
          </Button>
          <button
            className="w-full py-3 text-sm font-medium"
            style={{ color: CT.muted }}
            onClick={() => navigate("/dashboard")}
          >
            Back to dashboard
          </button>
        </div>

        <div className="max-w-md w-full mx-auto">
          <StepTracker current="live" />
        </div>
      </div>
    );
  }

  const isCall = session?.mode === "voice" || session?.mode === "video";
  const timerColor = secondsLeft <= 300 ? CT.red : "#FFFFFF";

  /* --------------- SCREEN 8B: VOICE / VIDEO --------------- */
  if (isCall) {
    return (
      <div className="min-h-screen relative" style={{ backgroundColor: CT.navy }}>
      <div className="max-w-md w-full mx-auto px-5 pt-3"><Logo compact withLink /></div>
        {session?.mode === "video" && (
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            muted
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <audio ref={remoteAudioRef} autoPlay />

        <div className="relative z-10 flex flex-col h-screen">
          <div className="flex items-center justify-between px-5 pt-5">
            <div>
              <p className="text-white font-semibold">{isDoctor ? patientName : doctorName}</p>
              <p className="text-xs text-white/60">
                {call.state === "connected"
                  ? "Connected"
                  : call.state === "reconnecting"
                    ? "Reconnecting..."
                    : call.state === "ended"
                      ? "Call not connected"
                      : "Connecting..."}
              </p>
              {call.error && (
                <div className="mt-2 max-w-[240px] rounded-xl bg-white/95 p-2.5 text-xs" style={{ color: CT.red }}>
                  {call.error}
                  <button className="block mt-1 font-semibold underline" onClick={() => call.start()}>
                    Try again
                  </button>
                </div>
              )}
              {isDoctor && (
                <button
                  onClick={() => setRxOpen(true)}
                  className="mt-2 rounded-full bg-white px-3 py-1.5 text-xs font-semibold"
                  style={{ color: CT.navy }}
                >
                  Write prescription
                </button>
              )}
            </div>
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10"
              style={{ color: timerColor }}
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="font-mono text-sm">{mmss(secondsLeft)}</span>
            </div>
          </div>

          {session?.mode === "voice" && (
            <div className="flex-1 flex flex-col items-center justify-center">
              <div className="w-28 h-28 rounded-full bg-white/10 flex items-center justify-center text-3xl font-bold text-white">
                {doctorName.replace("Dr. ", "").charAt(0)}
              </div>
              <p className="text-white text-lg font-semibold mt-5">{doctorName}</p>
            </div>
          )}

          {session?.mode === "video" && (
            <div className="flex-1 relative">
              <video
                ref={localVideoRef}
                autoPlay
                playsInline
                muted
                className="absolute bottom-4 right-4 w-28 h-40 rounded-2xl object-cover border-2 border-white/20"
                style={{ transform: "scaleX(-1)" }}
              />
            </div>
          )}

          {secondsLeft <= 300 && secondsLeft > 0 && (
            <div className="mx-5 mb-3 rounded-xl px-4 py-3 bg-white/10 flex items-center justify-between">
              <span className="text-sm text-white">5 minutes left</span>
              {isDoctor && (
                <Button size="sm" variant="secondary" onClick={extend}>
                  Extend +10 min
                </Button>
              )}
            </div>
          )}

          <div className="px-5 pb-8 flex items-center justify-center gap-4">
            <button
              onClick={call.toggleMic}
              className="w-14 h-14 rounded-full flex items-center justify-center bg-white/10 text-white"
            >
              {call.micOn ? <Mic className="w-5 h-5" /> : <MicOff className="w-5 h-5" />}
            </button>
            {session?.mode === "video" && (
              <button
                onClick={call.toggleCam}
                className="w-14 h-14 rounded-full flex items-center justify-center bg-white/10 text-white"
              >
                {call.camOn ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </button>
            )}
            <button
              onClick={call.toggleSpeaker}
              className="w-14 h-14 rounded-full flex items-center justify-center bg-white/10 text-white"
            >
              {call.speakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
            </button>
            <button
              onClick={() => handleEnd("manual")}
              className="w-16 h-16 rounded-full flex items-center justify-center text-white"
              style={{ backgroundColor: CT.red }}
            >
              <PhoneOff className="w-6 h-6" />
            </button>
          </div>
        </div>

        {isDoctor && sessionId && session && (
          <PrescriptionComposer
            open={rxOpen}
            onOpenChange={setRxOpen}
            sessionId={sessionId}
            doctorId={session.doctor_id}
            patientId={session.patient_id}
          />
        )}
        {/* Slide-up chat during a call */}
        <div
          className="absolute left-0 right-0 bottom-0 z-20 bg-white rounded-t-3xl shadow-2xl transition-transform duration-300"
          style={{
            height: "70vh",
            transform: minimizedChat ? "translateY(calc(100% - 44px))" : "translateY(0)",
          }}
        >
          <button
            className="w-full h-11 flex items-center justify-center gap-2 text-sm font-medium"
            style={{ color: CT.navy }}
            onClick={() => setMinimizedChat((v) => !v)}
          >
            <ChevronLeft
              className={`w-4 h-4 transition-transform ${minimizedChat ? "rotate-90" : "-rotate-90"}`}
            />
            {minimizedChat ? "Open chat" : "Hide chat"}
          </button>
          <div className="h-[calc(70vh-44px)]">
            {sessionId && (
              <RealtimeChat
                kind="consultation"
                parentId={sessionId}
                myRole={isPatient ? "patient" : "doctor"}
                onWritePrescription={isDoctor ? () => setRxOpen(true) : undefined}
              />
            )}
          </div>
        </div>
      </div>
    );
  }

  /* --------------- SCREEN 8A: CHAT CONSULTATION --------------- */
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <div className="max-w-md w-full mx-auto px-5 pt-3"><Logo compact withLink /></div>
      <div className="max-w-md w-full mx-auto flex-1 flex flex-col relative">
        <div
          className="flex items-center justify-between px-4 py-3 border-b"
          style={{ borderColor: CT.border }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center font-semibold"
              style={{ backgroundColor: CT.blueSoft, color: CT.blue }}
            >
              {doctorName.replace("Dr. ", "").charAt(0)}
            </div>
            <div>
              <p className="font-semibold text-sm" style={{ color: CT.navy }}>
                {isDoctor ? patientName : doctorName}
              </p>
              <p className="text-[11px]" style={{ color: CT.green }}>
                Online
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className="font-mono text-xs px-2.5 py-1 rounded-full"
              style={{
                backgroundColor: secondsLeft <= 300 ? "#FEF2F2" : CT.gray,
                color: secondsLeft <= 300 ? CT.red : CT.navy,
              }}
            >
              {mmss(secondsLeft)}
            </span>
            <button onClick={() => handleEnd("manual")} className="p-2 rounded-full" style={{ color: CT.red }}>
              <PhoneOff className="w-4 h-4" />
            </button>
          </div>
        </div>

        {secondsLeft <= 300 && secondsLeft > 0 && (
          <div
            className="mx-4 mt-3 rounded-xl px-4 py-2.5 flex items-center justify-between"
            style={{ backgroundColor: "#FEF2F2" }}
          >
            <span className="text-sm" style={{ color: CT.red }}>
              5 minutes left
            </span>
            {isDoctor && (
              <Button size="sm" variant="outline" onClick={extend}>
                Extend +10 min
              </Button>
            )}
          </div>
        )}

        <div className="flex-1 min-h-0">
          {sessionId && (
            <RealtimeChat
              kind="consultation"
              parentId={sessionId}
              myRole={isPatient ? "patient" : "doctor"}
              onWritePrescription={isDoctor ? () => setRxOpen(true) : undefined}
            />
          )}
        </div>
      </div>
      {isDoctor && sessionId && session && (
        <PrescriptionComposer
          open={rxOpen}
          onOpenChange={setRxOpen}
          sessionId={sessionId}
          doctorId={session.doctor_id}
          patientId={session.patient_id}
        />
      )}
      <div className="max-w-md w-full mx-auto">
        <StepTracker current="live" />
      </div>
    </div>
  );
}
