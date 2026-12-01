import { MockAIProvider } from "../background/ai/providers";
import { buildCacheKey, LookupCache } from "../background/cache";
import { DEFAULT_SETTINGS, type SavedWord, type UserSettings } from "../shared/types";
import { GenericVideoAdapter } from "./adapters/generic";
import { SubtitleOverlay } from "./ui/overlay";

/**
 * Standalone browser harness used by Playwright E2E tests to simulate
 * both desktop mouse hover and tablet touch interactions on a real HTML5 video + VTT page.
 */
declare global {
  interface Window {
    __WORDLENS_HARNESS__?: {
      savedWords: Array<Omit<SavedWord, "id" | "savedAt">>;
      settings: UserSettings;
      lookupCount: number;
      setAutoPause: (enabled: boolean) => void;
      pushCue: (text: string) => void;
      loadSrt: (content: string) => number;
    };
  }
}

function bootHarness(): void {
  const adapter = new GenericVideoAdapter();
  const provider = new MockAIProvider(20);
  const cache = new LookupCache();
  const savedWords: Array<Omit<SavedWord, "id" | "savedAt">> = [];
  let settings: UserSettings = {
    ...DEFAULT_SETTINGS,
    useMockProvider: true,
    hoverDelayMs: 120,
    pinDurationMs: 3500,
  };
  let lookupCount = 0;

  const overlay = new SubtitleOverlay(settings, {
    getVideo: () => adapter.getVideoElement(),
    getMountTarget: () => adapter.getOverlayMountTarget(),
    lookupWord: async (req) => {
      const key = buildCacheKey(req.word, req.wordIndex, req.sentence);
      const cached = await cache.get(key);
      if (cached) return cached;
      lookupCount += 1;
      const result = await provider.lookupWord(req);
      await cache.set(key, result);
      return result;
    },
    saveWord: async (payload) => {
      savedWords.push(payload);
    },
    onToggleAutoPause: (nextValue) => {
      settings = { ...settings, autoPause: nextValue };
    },
    onLoadSubtitleFile: (content) => adapter.loadExternalSubtitleFile(content),
  });

  adapter.setNativeSubtitlesHidden(true);
  adapter.onSubtitleChange((cue) => overlay.renderCue(cue));

  window.__WORDLENS_HARNESS__ = {
    savedWords,
    get settings() {
      return settings;
    },
    get lookupCount() {
      return lookupCount;
    },
    setAutoPause(enabled: boolean) {
      settings = { ...settings, autoPause: enabled };
      overlay.updateSettings(settings);
    },
    pushCue(text: string) {
      overlay.renderCue(text ? { id: `manual-${Date.now()}`, text } : null);
    },
    loadSrt(content: string) {
      return adapter.loadExternalSubtitleFile(content);
    },
  };
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootHarness);
} else {
  bootHarness();
}
