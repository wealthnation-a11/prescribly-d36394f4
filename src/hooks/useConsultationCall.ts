import { useCallback, useEffect, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/**
 * WebRTC call hook for the Consultation module.
 * Signaling (offer / answer / ICE / ready / hangup) travels through the
 * `consultation_call_signals` table over Realtime.
 *
 * Handshake: the patient is the caller (`isCaller = true`), the doctor answers.
 * - Caller sends an offer as soon as it is listening.
 * - The answering side announces `ready` once it is listening; the caller then
 *   sends a fresh offer, so it does not matter who opens the room first.
 * - ICE candidates are buffered until the remote description is set.
 */
export type CallState = "idle" | "connecting" | "connected" | "reconnecting" | "ended";

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
    { urls: "stun:stun.cloudflare.com:3478" },
    { urls: "stun:stun.services.mozilla.com:3478" },
  ],
  iceCandidatePoolSize: 4,
};

export function useConsultationCall(opts: {
  sessionId: string | null;
  isCaller: boolean;
  mode: "voice" | "video" | "chat";
  autoStart?: boolean;
}) {
  const { sessionId, isCaller, mode, autoStart } = opts;

  const [state, setState] = useState<CallState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(mode === "video");
  const [speakerOn, setSpeakerOn] = useState(true);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const userIdRef = useRef<string | null>(null);
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const seenRef = useRef<Set<string>>(new Set());
  /** Remote ICE candidates that arrived before the remote description. */
  const remoteIceQueue = useRef<RTCIceCandidateInit[]>([]);
  /** Local ICE candidates held back until our offer/answer has been sent. */
  const localIceQueue = useRef<RTCIceCandidateInit[]>([]);
  const descriptionSent = useRef(false);
  const activeRef = useRef(false);

  const sendSignal = useCallback(
    async (signal_type: string, payload: unknown) => {
      if (!sessionId || !userIdRef.current) return;
      const { error: e } = await supabase.from("consultation_call_signals").insert({
        session_id: sessionId,
        sender_id: userIdRef.current,
        signal_type,
        payload: payload as any,
      });
      if (e) console.error("call signal failed", signal_type, e.message);
    },
    [sessionId],
  );

  const closePeer = useCallback(() => {
    const pc = pcRef.current;
    if (pc) {
      pc.ontrack = null;
      pc.onicecandidate = null;
      pc.onconnectionstatechange = null;
      pc.close();
    }
    pcRef.current = null;
    remoteIceQueue.current = [];
    localIceQueue.current = [];
    descriptionSent.current = false;
  }, []);

  const cleanup = useCallback(() => {
    activeRef.current = false;
    closePeer();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLocalStream(null);
    setRemoteStream(null);
    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
      channelRef.current = null;
    }
  }, [closePeer]);

  const endCall = useCallback(() => {
    cleanup();
    setState("ended");
  }, [cleanup]);

  /** Build a fresh peer connection carrying the local tracks. */
  const createPeer = useCallback(() => {
    closePeer();
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;
    streamRef.current?.getTracks().forEach((t) => pc.addTrack(t, streamRef.current!));

    const remote = new MediaStream();
    pc.ontrack = (e) => {
      const tracks = e.streams[0]?.getTracks() ?? [e.track];
      tracks.forEach((t) => {
        if (!remote.getTracks().includes(t)) remote.addTrack(t);
      });
      setRemoteStream(new MediaStream(remote.getTracks()));
    };

    pc.onicecandidate = (e) => {
      if (!e.candidate) return;
      const c = e.candidate.toJSON();
      if (descriptionSent.current) sendSignal("ice", c);
      else localIceQueue.current.push(c);
    };

    pc.onconnectionstatechange = () => {
      if (pcRef.current !== pc) return;
      const s = pc.connectionState;
      if (s === "connected") setState("connected");
      else if (s === "disconnected") setState("reconnecting");
      else if (s === "failed") {
        setState("reconnecting");
        // The caller re-offers; the answering side asks for a new offer.
        if (isCaller) void sendOfferRef.current?.();
        else void sendSignal("ready", {});
      }
    };
    return pc;
  }, [closePeer, sendSignal, isCaller]);

  const flushLocalIce = useCallback(async () => {
    descriptionSent.current = true;
    const queued = localIceQueue.current;
    localIceQueue.current = [];
    for (const c of queued) await sendSignal("ice", c);
  }, [sendSignal]);

  const flushRemoteIce = useCallback(async (pc: RTCPeerConnection) => {
    const queued = remoteIceQueue.current;
    remoteIceQueue.current = [];
    for (const c of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch (err) {
        console.warn("stale ICE candidate ignored", err);
      }
    }
  }, []);

  const sendOfferRef = useRef<(() => Promise<void>) | null>(null);
  const sendOffer = useCallback(async () => {
    if (!activeRef.current) return;
    const pc = createPeer();
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await sendSignal("offer", { type: offer.type, sdp: offer.sdp });
    await flushLocalIce();
  }, [createPeer, sendSignal, flushLocalIce]);
  sendOfferRef.current = sendOffer;

  const handleSignal = useCallback(
    async (row: any) => {
      if (!row || row.sender_id === userIdRef.current) return;
      if (seenRef.current.has(row.id)) return;
      seenRef.current.add(row.id);
      if (!activeRef.current) return;
      try {
        if (row.signal_type === "ready" && isCaller) {
          // The other side just joined (or lost the connection): start a clean handshake.
          if (pcRef.current?.connectionState !== "connected") await sendOffer();
        } else if (row.signal_type === "offer" && !isCaller) {
          const pc = createPeer();
          await pc.setRemoteDescription(new RTCSessionDescription(row.payload));
          await flushRemoteIce(pc);
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          await sendSignal("answer", { type: answer.type, sdp: answer.sdp });
          await flushLocalIce();
        } else if (row.signal_type === "answer" && isCaller) {
          const pc = pcRef.current;
          if (pc && pc.signalingState === "have-local-offer") {
            await pc.setRemoteDescription(new RTCSessionDescription(row.payload));
            await flushRemoteIce(pc);
          }
        } else if (row.signal_type === "ice") {
          const pc = pcRef.current;
          if (pc && pc.remoteDescription) {
            await pc.addIceCandidate(new RTCIceCandidate(row.payload));
          } else {
            remoteIceQueue.current.push(row.payload);
          }
        } else if (row.signal_type === "hangup") {
          endCall();
        }
      } catch (err) {
        console.error("signal handling error", row.signal_type, err);
      }
    },
    [isCaller, sendOffer, createPeer, flushRemoteIce, flushLocalIce, sendSignal, endCall],
  );
  const handleSignalRef = useRef(handleSignal);
  handleSignalRef.current = handleSignal;

  const start = useCallback(async () => {
    if (!sessionId || mode === "chat") return;
    setError(null);
    setState("connecting");
    const { data: auth } = await supabase.auth.getUser();
    userIdRef.current = auth.user?.id ?? null;
    if (!userIdRef.current) {
      setError("Please sign in again to join the call.");
      setState("ended");
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: mode === "video" });
    } catch (err: any) {
      const denied = err?.name === "NotAllowedError" || err?.name === "SecurityError";
      setError(
        denied
          ? `Allow ${mode === "video" ? "camera and microphone" : "microphone"} access in your browser settings, then try again.`
          : `We couldn't reach your ${mode === "video" ? "camera or microphone" : "microphone"}. Check that no other app is using it.`,
      );
      setState("ended");
      return;
    }
    streamRef.current = stream;
    setLocalStream(stream);
    activeRef.current = true;

    // Clear our own signals from an earlier attempt so the other side never replays them.
    await supabase
      .from("consultation_call_signals")
      .delete()
      .eq("session_id", sessionId)
      .eq("sender_id", userIdRef.current);

    if (channelRef.current) supabase.removeChannel(channelRef.current);
    const channel = supabase
      .channel(`call-signals-${sessionId}-${userIdRef.current}-${Date.now()}-${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "consultation_call_signals", filter: `session_id=eq.${sessionId}` },
        ({ new: row }: any) => void handleSignalRef.current(row),
      )
      .subscribe((status) => {
        if (status !== "SUBSCRIBED" || !activeRef.current) return;
        // Only announce once we are listening, so nothing is missed.
        if (isCaller) void sendOfferRef.current?.();
        else void sendSignal("ready", {});
      });
    channelRef.current = channel;
  }, [sessionId, mode, isCaller, sendSignal]);

  useEffect(() => {
    if (autoStart && sessionId && mode !== "chat") {
      start().catch((e) => {
        console.error("call start failed", e);
        setError("The call could not start. Please try again.");
        setState("ended");
      });
    }
    return () => cleanup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, sessionId, mode]);

  const toggleMic = () => {
    const next = !micOn;
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = next));
    setMicOn(next);
  };
  const toggleCam = () => {
    const next = !camOn;
    streamRef.current?.getVideoTracks().forEach((t) => (t.enabled = next));
    setCamOn(next);
  };
  const toggleSpeaker = () => setSpeakerOn((v) => !v);

  const hangup = async () => {
    await sendSignal("hangup", {});
    endCall();
  };

  return {
    state,
    error,
    localStream,
    remoteStream,
    micOn,
    camOn,
    speakerOn,
    toggleMic,
    toggleCam,
    toggleSpeaker,
    start,
    hangup,
  };
}
