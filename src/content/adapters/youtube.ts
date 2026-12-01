import { cleanSubtitleText } from "../ui/tokenizer";
import type { SiteAdapter, SubtitleCue } from "./adapter";

const HIDE_STYLE_ID = "wordlens-youtube-hide-native";

export class YouTubeAdapter implements SiteAdapter {
  readonly name = "youtube";

  matches(url: URL): boolean {
    return (
      url.hostname === "www.youtube.com" ||
      url.hostname === "m.youtube.com" ||
      url.hostname === "youtube.com"
    );
  }

  getVideoElement(): HTMLVideoElement | null {
    return (
      document.querySelector<HTMLVideoElement>("video.html5-main-video") ??
      document.querySelector<HTMLVideoElement>("video")
    );
  }

  getOverlayMountTarget(): HTMLElement {
    const fsEl =
      document.fullscreenElement ??
      (document as Document & { webkitFullscreenElement?: Element | null })
        .webkitFullscreenElement ??
      null;
    if (fsEl instanceof HTMLElement) {
      return fsEl;
    }
    return (
      document.querySelector<HTMLElement>("#movie_player") ??
      document.querySelector<HTMLElement>(".html5-video-player") ??
      document.body
    );
  }

  setNativeSubtitlesHidden(hidden: boolean): void {
    let styleEl = document.getElementById(HIDE_STYLE_ID) as HTMLStyleElement | null;
    if (hidden) {
      if (!styleEl) {
        styleEl = document.createElement("style");
        styleEl.id = HIDE_STYLE_ID;
        styleEl.textContent = `
          .ytp-caption-window-container {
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

  onSubtitleChange(callback: (cue: SubtitleCue | null) => void): () => void {
    let lastText = "";
    let cueCounter = 0;

    const readCaptions = () => {
      const segments = Array.from(
        document.querySelectorAll<HTMLElement>(".ytp-caption-segment"),
      );
      const text = cleanSubtitleText(
        segments.map((el) => el.textContent ?? "").join(" "),
      );

      if (text === lastText) return;
      lastText = text;

      if (!text) {
        callback(null);
      } else {
        callback({
          id: `yt-${++cueCounter}`,
          text,
        });
      }
    };

    const observer = new MutationObserver(readCaptions);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    readCaptions();

    return () => {
      observer.disconnect();
      this.setNativeSubtitlesHidden(false);
    };
  }
}
