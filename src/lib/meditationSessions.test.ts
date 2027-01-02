import { describe, expect, it } from "vitest";
import { LONG_MEDITATIONS, youtubeEmbedUrl, youtubePlayerState } from "./meditationSessions";

describe("long meditation sessions", () => {
  it("every session lasts 20 to 30 minutes", () => {
    expect(LONG_MEDITATIONS.length).toBeGreaterThanOrEqual(6);
    for (const s of LONG_MEDITATIONS) {
      expect(s.minutes, s.title).toBeGreaterThanOrEqual(20);
      expect(s.minutes, s.title).toBeLessThanOrEqual(30);
    }
  });
  it("each session is a different video", () => {
    expect(new Set(LONG_MEDITATIONS.map((s) => s.youtubeId)).size).toBe(LONG_MEDITATIONS.length);
  });
  it("plays inside the app from YouTube rather than a downloaded file", () => {
    expect(youtubeEmbedUrl("-uAYDTOeNKM", "https://prescriblycare.com")).toBe(
      "https://www.youtube-nocookie.com/embed/-uAYDTOeNKM?enablejsapi=1&autoplay=1&playsinline=1&rel=0&modestbranding=1&origin=https%3A%2F%2Fprescriblycare.com",
    );
  });
  it("counts minutes only while the video reports it is playing", () => {
    expect(youtubePlayerState('{"event":"infoDelivery","info":{"playerState":1}}')).toBe(1);
    expect(youtubePlayerState('{"event":"infoDelivery","info":{"playerState":2}}')).toBe(2);
    expect(youtubePlayerState('{"event":"infoDelivery","info":{"currentTime":3}}')).toBeNull();
    expect(youtubePlayerState('{"event":"onStateChange","info":1}')).toBe(1);
    expect(youtubePlayerState('{"event":"onStateChange","info":0}')).toBe(0);
    expect(youtubePlayerState("not json")).toBeNull();
  });
});
