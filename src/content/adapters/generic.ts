import { cleanSubtitleText } from "../ui/tokenizer";
import type { SiteAdapter, SubtitleCue } from "./adapter";
import {
  findCueAtTime,
  parseSubtitleFile,
  type TimedSubtitleCue,
} from "./srtParser";

const HIDE_DOM_CAPTION_STYLE_ID = "wordlens-generic-hide-dom-captions";

/**
 * Known DOM caption selectors used by popular embedded movie/series players:
 * JWPlayer, Video.js, Plyr, Artplayer, DPlayer, Shaka, Flowplayer, Clappr, etc.
 */
const DOM_CAPTION_SELECTORS = [
  ".jw-captions .jw-text-track-cue",
  ".jw-captions",
  ".vjs-text-track-display .vjs-text-track-cue",
  ".vjs-text-track-cue",
  ".plyr__captions .plyr__caption",
  ".plyr__captions",
  ".art-subtitle",
  ".dplayer-subtitle",
  ".shaka-text-container",
  ".fp-captions",
  ".clappr-subtitles",
  "[data-testid='subtitles-container']",
  "[class*='subtitle-text']",
  "[class*='caption-text']",
];

export class GenericVideoAdapter implements SiteAdapter {
  readonly name = "generic";
  private externalCues: TimedSubtitleCue[] = [];
  private activeCallback: ((cue: SubtitleCue | null) => void) | null = null;
  private nativeHidden = false;
  private lastEmittedText = "";
  private cueCounter = 0;
  private domCaptionsActive = false;

  matches(_url: URL): boolean {
    return true;
  }

  getVideoElement(): HTMLVideoElement | null {
    const videos = Array.from(document.querySelectorAll<HTMLVideoElement>("video"));
    if (videos.length === 0) return null;
    return videos.sort((a, b) => {
      const areaA = a.clientWidth * a.clientHeight;
      const areaB = b.clientWidth * b.clientHeight;
      return areaB - areaA;
    })[0];
  }

  getOverlayMountTarget(): HTMLElement {
    const fsEl =
      document.fullscreenElement ??
      (document as Document & { webkitFullscreenElement?: Element | null })
        .webkitFullscreenElement ??
      null;
    if (fsEl instanceof HTMLElement) {
      return fsEl.tagName === "VIDEO" ? fsEl.parentElement ?? document.body : fsEl;
    }

    const video = this.getVideoElement();
    if (video) {
      // Prefer known player root wrappers so overlay sits above player controls cleanly
      const playerRoot = video.closest<HTMLElement>(
        ".jwplayer, .video-js, .plyr, .art-video-player, .dplayer, .shaka-video-container, [data-player]",
      );
      if (playerRoot) return playerRoot;

      if (video.parentElement) {
        const parentStyle = window.getComputedStyle(video.parentElement);
        if (parentStyle.position === "static") {
          video.parentElement.style.position = "relative";
        }
        return video.parentElement;
      }
    }
    return document.body;
  }

  setNativeSubtitlesHidden(hidden: boolean): void {
    this.nativeHidden = hidden;
    const video = this.getVideoElement();
    if (video) {
      for (let i = 0; i < video.textTracks.length; i++) {
        const track = video.textTracks[i];
        if (hidden && track.mode === "showing") {
          track.mode = "hidden";
        } else if (!hidden && track.mode === "hidden") {
          track.mode = "showing";
        }
      }
    }

    this.syncDomCaptionHiding();
  }

  private syncDomCaptionHiding(): void {
    let styleEl = document.getElementById(
      HIDE_DOM_CAPTION_STYLE_ID,
    ) as HTMLStyleElement | null;
    if (this.nativeHidden && this.domCaptionsActive) {
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = HIDE_DOM_CAPTION_STYLE_ID;
        styleEl.textContent = `
          ${DOM_CAPTION_SELECTORS.join(",\n")} {
            opacity: 0 !important;
            pointer-events: none !important;
          }
        `;
        document.head.appendChild(styleEl);
      }
    } else if (styleEl) {
      styleEl.remove();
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

  private readDomCaptions(): string {
    for (const selector of DOM_CAPTION_SELECTORS) {
      const nodes = Array.from(document.querySelectorAll<HTMLElement>(selector));
      if (nodes.length === 0) continue;
      // Ignore anything inside our own shadow host
      const texts = nodes
        .filter((n) => !n.closest("#wordlens-sub-host"))
        .map((n) => n.textContent ?? "")
        .map((t) => cleanSubtitleText(t))
        .filter(Boolean);
      if (texts.length > 0) {
        return Array.from(new Set(texts)).join("\n");
      }
    }
    return "";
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

    const readActiveTrackText = (): string => {
      const tracks = video.textTracks;
      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (track.mode === "disabled") continue;
        const activeCues = track.activeCues;
        if (!activeCues || activeCues.length === 0) continue;
        const lines: string[] = [];
        for (let j = 0; j < activeCues.length; j++) {
          const cue = activeCues[j] as VTTCue;
          if (typeof cue.text === "string") {
            lines.push(cue.text);
          }
        }
        if (lines.length > 0) return lines.join("\n");
      }
      return "";
    };

    const syncAllSources = () => {
      // 1. External user-loaded SRT/VTT takes top priority
      if (this.externalCues.length > 0) {
        const cue = findCueAtTime(this.externalCues, video.currentTime);
        emitText(cue?.text ?? "");
        return;
      }

      // 2. Native HTML5 video.textTracks
      const trackText = readActiveTrackText();
      if (trackText) {
        emitText(trackText);
        return;
      }

      // 3. Popular custom web player DOM captions (JWPlayer, Video.js, Plyr, etc.)
      const domText = this.readDomCaptions();
      if (domText) {
        if (!this.domCaptionsActive) {
          this.domCaptionsActive = true;
          this.syncDomCaptionHiding();
        }
        emitText(domText);
        return;
      }

      emitText("");
    };

    const boundTracks = new WeakSet<TextTrack>();
    const trackCleanups: Array<() => void> = [];

    const bindTracks = () => {
      const tracks = video.textTracks;
      let preferredTrack: TextTrack | null = null;

      for (let i = 0; i < tracks.length; i++) {
        const track = tracks[i];
        if (track.mode === "showing") {
          preferredTrack = track;
          break;
        }
      }
      if (!preferredTrack) {
        for (let i = 0; i < tracks.length; i++) {
          const track = tracks[i];
          if (
            track.language?.toLowerCase().startsWith("en") ||
            track.label?.toLowerCase().includes("english") ||
            track.label?.toLowerCase().includes("ingilizce")
          ) {
            preferredTrack = track;
            break;
          }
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

        if (!boundTracks.has(track)) {
          boundTracks.add(track);
          const onCueChange = () => syncAllSources();
          track.addEventListener("cuechange", onCueChange);
          trackCleanups.push(() =>
            track.removeEventListener("cuechange", onCueChange),
          );
        }
      }

      syncAllSources();
    };

    const onTracksChanged = () => bindTracks();
    video.textTracks.addEventListener("addtrack", onTracksChanged);
    video.textTracks.addEventListener("change", onTracksChanged);
    video.addEventListener("timeupdate", syncAllSources);

    const domObserver = new MutationObserver(() => {
      if (this.externalCues.length === 0) {
        syncAllSources();
      }
    });
    domObserver.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    bindTracks();

    return () => {
      this.activeCallback = null;
      this.domCaptionsActive = false;
      video.textTracks.removeEventListener("addtrack", onTracksChanged);
      video.textTracks.removeEventListener("change", onTracksChanged);
      video.removeEventListener("timeupdate", syncAllSources);
      domObserver.disconnect();
      for (const cleanup of trackCleanups) cleanup();
      this.setNativeSubtitlesHidden(false);
    };
  }
}
