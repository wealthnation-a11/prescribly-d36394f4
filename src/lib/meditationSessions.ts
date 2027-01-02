/** Long meditation sessions, played as embedded YouTube videos (never downloaded). */
export interface LongMeditation {
  id: string;
  title: string;
  /** Whole minutes of the video, always 20 to 30. */
  minutes: number;
  category: "Calm" | "Sleep" | "Guided";
  credit: string;
  youtubeId: string;
}

export const LONG_MEDITATIONS: LongMeditation[] = [
  { id: "healing-sounds", title: "Healing Sound Bath", minutes: 30, category: "Calm", credit: "Deep Breath, Relaxing Music", youtubeId: "SzpjbJmlzbk" },
  { id: "sound-therapy", title: "Calming Sound Therapy", minutes: 30, category: "Calm", credit: "MindfulPeace", youtubeId: "-uAYDTOeNKM" },
  { id: "peaceful-piano", title: "Peaceful Piano", minutes: 20, category: "Calm", credit: "Chloe Flower", youtubeId: "rbADBH36Ork" },
  { id: "pure-calm-sleep", title: "Pure Calm for Sleep", minutes: 30, category: "Sleep", credit: "5 MIN TO ZEN", youtubeId: "3VIt0B1bDWc" },
  { id: "deep-sleep-music", title: "Deep Sleep Music", minutes: 30, category: "Sleep", credit: "Yellow Brick Cinema", youtubeId: "kCjqyFnlTFM" },
  { id: "night-forest", title: "Night Forest Wind-down", minutes: 30, category: "Guided", credit: "MindfulPeace", youtubeId: "G8j-STrS9VY" },
  { id: "anxiety-relief", title: "Guided Anxiety Relief", minutes: 30, category: "Guided", credit: "Jessica Kinni", youtubeId: "qJQlmCRSSzs" },
  { id: "yoga-nidra-heart", title: "Yoga Nidra Deep Rest", minutes: 29, category: "Guided", credit: "Ally Boothroyd", youtubeId: "3ulKTVR4mfo" },
];

/** Privacy-friendly player address with the controls the app needs to follow real play time. */
export const youtubeEmbedUrl = (youtubeId: string, origin: string) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(youtubeId)}?enablejsapi=1&autoplay=1&playsinline=1&rel=0&modestbranding=1&origin=${encodeURIComponent(origin)}`;

/** Reads the play state YouTube reports (1 playing, 2 paused, 0 ended); null for any other message. */
export function youtubePlayerState(raw: unknown): number | null {
  try {
    const data = typeof raw === "string" ? JSON.parse(raw) : raw;
    // YouTube sends the state either inside a status update or as a direct state-change event.
    const info = (data as any)?.info;
    const state = (data as any)?.event === "onStateChange" && typeof info === "number" ? info : info?.playerState;
    return typeof state === "number" ? state : null;
  } catch {
    return null;
  }
}
