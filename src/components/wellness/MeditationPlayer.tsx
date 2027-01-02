import { useEffect, useRef, useState } from "react";
import { Pause, Play, Square, Volume2, X } from "lucide-react";
import {
  CALMING_TRACKS, getCalmingVolume, playCalmingTrack, setCalmingPaused, setCalmingVolume,
} from "@/lib/wellnessAlarm";
import { youtubeEmbedUrl, youtubePlayerState } from "@/lib/meditationSessions";

export interface MeditationSession {
  title: string;
  minutes: number;
  category: string;
  color: string;
  trackId: string;
  /** Long sessions play an embedded YouTube video instead of a built-in sound. */
  youtubeId?: string;
  credit?: string;
}

interface Props {
  session: MeditationSession;
  /** Called once when the sitting ends, with the real start time and whole minutes sat. */
  onFinish: (result: { startedAt: Date; minutes: number; completed: boolean }) => void;
  onClose: () => void;
}

const BREATH = ["Breathe in", "Hold", "Breathe out", "Hold"];
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Full-screen meditation sitting: plays a calming sound with a countdown, pause, stop and volume. */
export default function MeditationPlayer({ session, onFinish, onClose }: Props) {
  const total = session.minutes * 60;
  const [trackId, setTrackId] = useState(session.trackId);
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [volume, setVolume] = useState(() => Math.round(getCalmingVolume() * 100));
  const handle = useRef<{ stop: () => void } | null>(null);
  const startedAt = useRef(new Date());
  const elapsedRef = useRef(0);
  const lastTick = useRef<number | null>(null);
  const finished = useRef(false);
  const video = !!session.youtubeId;
  const frame = useRef<HTMLIFrameElement>(null);
  // For a video session, time counts only while YouTube says the video is playing.
  const [videoPlaying, setVideoPlaying] = useState(false);
  const counting = video ? videoPlaying : playing;
  const tell = (func: string, args: unknown[] = []) =>
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "command", func, args }), "*");

  useEffect(() => {
    if (!video) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow) return;
      const state = youtubePlayerState(e.data);
      if (state === null) return;
      setVideoPlaying(state === 1);
      if (state === 0) finish(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [video]);

  // The sound starts as this screen opens, which happens inside the tap on Play.
  useEffect(() => {
    if (video) return;
    void setCalmingPaused(false);
    handle.current = playCalmingTrack(trackId);
    return () => { handle.current?.stop(); handle.current = null; };
  }, [trackId, video]);

  // Leaving the screen always lets other sounds (alarms) play again.
  useEffect(() => () => { void setCalmingPaused(false); }, []);

  const finish = (completed: boolean) => {
    if (finished.current) return;
    finished.current = true;
    handle.current?.stop(); handle.current = null;
    void setCalmingPaused(false);
    onFinish({ startedAt: startedAt.current, minutes: Math.floor(elapsedRef.current / 60), completed });
  };

  useEffect(() => {
    if (!counting) { lastTick.current = null; return; }
    const id = window.setInterval(() => {
      const now = Date.now();
      if (lastTick.current !== null) elapsedRef.current += (now - lastTick.current) / 1000;
      lastTick.current = now;
      setElapsed(elapsedRef.current);
      if (elapsedRef.current >= total) { elapsedRef.current = total; finish(true); }
    }, 250);
    lastTick.current = Date.now();
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counting, total]);

  const toggle = async () => {
    if (video) { tell(videoPlaying ? "pauseVideo" : "playVideo"); return; }
    const next = !playing;
    await setCalmingPaused(!next);
    setPlaying(next);
  };

  const changeVolume = (v: number) => {
    setVolume(v);
    if (video) tell("setVolume", [v]); else setCalmingVolume(v / 100);
  };

  const remaining = Math.max(0, total - elapsed);
  const pct = Math.min(100, (elapsed / total) * 100);
  const size = 220, stroke = 10, r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const breathing = session.category === "Breathing";
  const cue = BREATH[Math.floor(elapsed / 4) % 4];

  return (
    <div role="dialog" aria-modal="true" aria-label={`${session.title} meditation`}
      className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto"
      style={{ background: `radial-gradient(circle at 50% 30%, ${session.color}33, transparent 65%), #080C12`, color: "white" }}>
      <div className="w-full max-w-[480px] px-6 pt-6 pb-10 flex flex-col items-center min-h-full">
        <div className="w-full flex justify-end">
          <button type="button" aria-label="Close" onClick={() => { finish(false); onClose(); }}
            className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.08)" }}>
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="mt-2 text-center">
          <div style={{ fontSize: 24, fontWeight: 500 }}>{session.title}</div>
          <div className="text-[13px] mt-1" style={{ color: "rgba(255,255,255,0.65)" }}>
            {session.minutes} min · {session.category}
          </div>
        </div>

        {video && (
          <div className="mt-5 w-full overflow-hidden rounded-2xl" style={{ aspectRatio: "16 / 9", background: "#000" }}>
            <iframe ref={frame} title={`${session.title} video`} className="h-full w-full" style={{ border: 0 }}
              src={youtubeEmbedUrl(session.youtubeId!, window.location.origin)}
              allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen
              onLoad={() => {
                // Ask YouTube to report play and pause, so only real listening time is saved.
                frame.current?.contentWindow?.postMessage(JSON.stringify({ event: "listening", id: 1, channel: "widget" }), "*");
                tell("addEventListener", ["onStateChange"]);
              }} />
          </div>
        )}

        <div className="relative mt-8" style={{ width: size, height: size }}>
          <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
            <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.1)" strokeWidth={stroke} fill="none" />
            <circle cx={size / 2} cy={size / 2} r={r} stroke={session.color} strokeWidth={stroke} fill="none"
              strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (pct / 100) * c}
              style={{ transition: "stroke-dashoffset 300ms linear" }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div aria-live="off" data-testid="meditation-remaining" style={{ fontSize: 44, fontWeight: 300, lineHeight: 1 }}>{fmt(remaining)}</div>
            <div className="text-[12px] uppercase tracking-[0.2em] mt-2" style={{ color: "rgba(255,255,255,0.6)" }}>
              {video ? (videoPlaying ? "Remaining" : elapsed > 0 ? "Paused" : "Tap play on the video") : !playing ? "Paused" : breathing ? cue : "Remaining"}
            </div>
          </div>
        </div>

        <div className="mt-8 flex items-center gap-5">
          <button type="button" onClick={toggle} aria-label={counting ? "Pause" : "Resume"}
            className="w-16 h-16 rounded-full flex items-center justify-center" style={{ background: "white", color: "#080C12" }}>
            {counting ? <Pause className="w-6 h-6" fill="currentColor" /> : <Play className="w-6 h-6 ml-0.5" fill="currentColor" />}
          </button>
          <button type="button" onClick={() => finish(false)} aria-label="End session"
            className="h-12 px-5 rounded-full flex items-center gap-2 text-[14px]"
            style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.15)" }}>
            <Square className="w-4 h-4" /> End session
          </button>
        </div>

        <label className="mt-8 w-full flex items-center gap-3 text-[13px]" style={{ color: "rgba(255,255,255,0.7)" }}>
          <Volume2 className="w-4 h-4 shrink-0" />
          <span className="sr-only">Volume</span>
          <input type="range" min={0} max={100} value={volume} onChange={(e) => changeVolume(Number(e.target.value))}
            className="flex-1" style={{ accentColor: session.color }} />
        </label>

        {video ? (
          <p className="mt-6 w-full text-[12px]" style={{ color: "rgba(255,255,255,0.5)" }}>
            Music by {session.credit} on YouTube. Your minutes are saved only while the video plays, so keep this screen open.
          </p>
        ) : (
          <div className="mt-6 w-full">
            <div className="text-[11px] uppercase tracking-[0.2em] mb-2" style={{ color: "rgba(255,255,255,0.55)" }}>Sound</div>
            <div className="flex flex-wrap gap-2">
              {CALMING_TRACKS.map((t) => (
                <button key={t.id} type="button" onClick={() => setTrackId(t.id)} aria-pressed={trackId === t.id}
                  className="h-9 px-3.5 rounded-full text-[12px]"
                  style={trackId === t.id
                    ? { background: session.color, color: "#fff" }
                    : { color: "rgba(255,255,255,0.7)", background: "rgba(255,255,255,0.05)", border: "0.5px solid rgba(255,255,255,0.12)" }}>
                  {t.name}
                </button>
              ))}
            </div>
            <p className="mt-4 text-[12px]" style={{ color: "rgba(255,255,255,0.5)" }}>
              No sound? Turn up your phone's media volume and check it is not on silent.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
