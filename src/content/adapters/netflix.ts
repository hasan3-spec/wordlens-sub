import { cleanSubtitleText } from "../ui/tokenizer";
import type { SiteAdapter, SubtitleCue } from "./adapter";

const HIDE_STYLE_ID = "wordlens-netflix-hide-native";

export class NetflixAdapter implements SiteAdapter {
  readonly name = "netflix";

  matches(url: URL): boolean {
    return url.hostname === "www.netflix.com" || url.hostname.endsWith(".netflix.com");
  }

  getVideoElement(): HTMLVideoElement | null {
    return document.querySelector<HTMLVideoElement>("video");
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
      document.querySelector<HTMLElement>(".watch-video") ??
      document.querySelector<HTMLElement>('[data-uia="video-canvas"]') ??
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
          .player-timedtext {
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

    const readNetflixCaptions = () => {
      const nodes = Array.from(
        document.querySelectorAll<HTMLElement>(
          ".player-timedtext-text-container span",
        ),
      );
      const text = cleanSubtitleText(
        nodes.map((n) => n.textContent ?? "").join(" "),
      );

      if (text === lastText) return;
      lastText = text;

      if (!text) {
        callback(null);
      } else {
        callback({
          id: `nf-${++cueCounter}`,
          text,
        });
      }
    };

    const observer = new MutationObserver(readNetflixCaptions);
    const root =
      document.querySelector(".watch-video") ?? document.body;

    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    readNetflixCaptions();

    return () => {
      observer.disconnect();
      this.setNativeSubtitlesHidden(false);
    };
  }
}
