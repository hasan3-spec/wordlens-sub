import { cleanSubtitleText } from "../ui/tokenizer";
import type { SiteAdapter, SubtitleCue } from "./adapter";
import {
  findCueAtTime,
  parseSubtitleFile,
  type TimedSubtitleCue,
} from "./srtParser";

export class GenericVideoAdapter implements SiteAdapter {
  readonly name = "generic";
  private externalCues: TimedSubtitleCue[] = [];
  private activeCallback: ((cue: SubtitleCue | null) => void) | null = null;
  private nativeHidden = false;
  private lastEmittedText = "";
  private cueCounter = 0;

  matches(_url: URL): boolean {
    return true;
  }

  getVideoElement(): HTMLVideoElement | null {
    const videos = Array.from(document.querySelectorAll<HTMLVideoElement>("video"));
    if (videos.length === 0) return null;
    // Prefer the largest visible video on page
    return videos.sort((a, b) => {
      const areaA = a.clientWidth * a.clientHeight;
      const areaB = b.clientWidth * b.clientHeight;
      return areaB - areaA;
    })[0];
  }

  getOverlayMountTarget(): HTMLElement {
    if (document.fullscreenElement instanceof HTMLElement) {
      return document.fullscreenElement;
    }
    const video = this.getVideoElement();
    if (video?.parentElement) {
      const parentStyle = window.getComputedStyle(video.parentElement);
      if (parentStyle.position === "static") {
        video.parentElement.style.position = "relative";
      }
      return video.parentElement;
    }
    return document.body;
  }

  setNativeSubtitlesHidden(hidden: boolean): void {
    this.nativeHidden = hidden;
    const video = this.getVideoElement();
    if (!video) return;

    for (let i = 0; i < video.textTracks.length; i++) {
      const track = video.textTracks[i];
      if (hidden && track.mode === "showing") {
        // 'hidden' keeps cuechange events firing while hiding browser native captions
        track.mode = "hidden";
      } else if (!hidden && track.mode === "hidden") {
        track.mode = "showing";
      }
    }
  }

  loadExternalSubtitleFile(content: string): number {
    this.externalCues = parseSubtitleFile(content);
    this.lastEmittedText = "";
    const video = this.getVideoElement();
    if (video && this.activeCallback) {
      const active = findCueAtTime(this.externalCues, video.currentTime);
      this.activeCallback(active);
    }
    return this.externalCues.length;
  }

  onSubtitleChange(callback: (cue: SubtitleCue | null) => void): () => void {
    this.activeCallback = callback;
    const video = this.getVideoElement();
    if (!video) {
      return () => {
        this.activeCallback = null;
      };
    }

    const emitText = (text: string) => {
      const cleaned = cleanSubtitleText(text);
      if (cleaned === this.lastEmittedText) return;
      this.lastEmittedText = cleaned;
      if (!cleaned) {
        callback(null);
      } else {
        callback({ id: `gen-${++this.cueCounter}`, text: cleaned });
      }
    };

    const handleTimeUpdate = () => {
      if (this.externalCues.length > 0) {
        const cue = findCueAtTime(this.externalCues, video.currentTime);
        emitText(cue?.text ?? "");
      }
    };

    const readActiveTrack = (track: TextTrack) => {
      if (this.externalCues.length > 0) return; // External SRT takes precedence
      const activeCues = track.activeCues;
      if (!activeCues || activeCues.length === 0) {
        emitText("");
        return;
      }
      const lines: string[] = [];
      for (let i = 0; i < activeCues.length; i++) {
        const cue = activeCues[i] as VTTCue;
        if (typeof cue.text === "string") {
          lines.push(cue.text);
        }
      }
      emitText(lines.join("\n"));
    };

    const trackCleanups: Array<() => void> = [];

    const bindTracks = () => {
      const tracks = video.textTracks;
      let preferredTrack: TextTrack | null = null;

      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (
          track.language?.toLowerCase().startsWith("en") ||
          track.label?.toLowerCase().includes("english") ||
          track.mode === "showing"
        ) {
          preferredTrack = track;
          break;
        }
      }
      if (!preferredTrack && tracks.length > 0) {
        preferredTrack = tracks[0];
      }

      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (track === preferredTrack && track.mode === "disabled") {
          track.mode = this.nativeHidden ? "hidden" : "showing";
        } else if (this.nativeHidden && track.mode === "showing") {
          track.mode = "hidden";
        }
        const onCueChange = () => readActiveTrack(track);
        track.addEventListener("cuechange", onCueChange);
        trackCleanups.push(() =>
          track.removeEventListener("cuechange", onCueChange),
        );
        if (track === preferredTrack) {
          readActiveTrack(track);
        }
      }
    };

    bindTracks();
    video.addEventListener("timeupdate", handleTimeUpdate);

    return () => {
      this.activeCallback = null;
      video.removeEventListener("timeupdate", handleTimeUpdate);
      for (const cleanup of trackCleanups) cleanup();
      this.setNativeSubtitlesHidden(false);
    };
  }
}
