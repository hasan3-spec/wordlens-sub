import { onSettingsChanged } from "../shared/storage";
import type {
  RuntimeMessage,
  RuntimeResponse,
  SavedWord,
  UserSettings,
  WordLookupRequest,
  WordLookupResponse,
} from "../shared/types";
import { DEFAULT_SETTINGS } from "../shared/types";
import type { SiteAdapter } from "./adapters/adapter";
import { GenericVideoAdapter } from "./adapters/generic";
import { NetflixAdapter } from "./adapters/netflix";
import { YouTubeAdapter } from "./adapters/youtube";
import { SubtitleOverlay } from "./ui/overlay";

async function sendRuntimeMessage<T>(message: RuntimeMessage): Promise<T> {
  const response = (await chrome.runtime.sendMessage(
    message,
  )) as RuntimeResponse<T>;
  if (!response || !response.ok) {
    throw new Error(response?.error ?? "Arka plan servisiyle iletişim kurulamadı.");
  }
  return response.data;
}

function selectAdapter(url: URL): SiteAdapter {
  const adapters: SiteAdapter[] = [
    new YouTubeAdapter(),
    new NetflixAdapter(),
    new GenericVideoAdapter(),
  ];
  return adapters.find((a) => a.matches(url)) ?? adapters[adapters.length - 1];
}

class WordLensContentApp {
  private adapter: SiteAdapter | null = null;
  private overlay: SubtitleOverlay | null = null;
  private stopSubObserver: (() => void) | null = null;
  private stopSettingsListener: (() => void) | null = null;
  private settings: UserSettings = { ...DEFAULT_SETTINGS };
  private lastUrl = window.location.href;

  async init(): Promise<void> {
    try {
      this.settings = await sendRuntimeMessage<UserSettings>({
        type: "GET_SETTINGS",
      });
    } catch {
      this.settings = { ...DEFAULT_SETTINGS };
    }

    this.stopSettingsListener = onSettingsChanged((next) => {
      this.settings = next;
      this.overlay?.updateSettings(next);
      this.adapter?.setNativeSubtitlesHidden(next.enabled);
    });

    this.attachForCurrentPage();
    this.watchSpaNavigation();
  }

  private lastVideoEl: HTMLVideoElement | null = null;

  private attachForCurrentPage(): void {
    this.detach();

    const adapter = selectAdapter(new URL(window.location.href));
    const videoEl = adapter.getVideoElement();
    if (adapter.name === "generic" && !videoEl) {
      return;
    }

    this.lastVideoEl = videoEl;
    this.adapter = adapter;
    this.overlay = new SubtitleOverlay(this.settings, {
      getVideo: () => adapter.getVideoElement(),
      getMountTarget: () => adapter.getOverlayMountTarget(),
      lookupWord: (req: WordLookupRequest) =>
        sendRuntimeMessage<WordLookupResponse>({
          type: "LOOKUP_WORD",
          payload: req,
        }),
      saveWord: async (payload: Omit<SavedWord, "id" | "savedAt">) => {
        await sendRuntimeMessage<SavedWord>({
          type: "SAVE_WORD",
          payload,
        });
      },
      onToggleAutoPause: (nextValue: boolean) => {
        sendRuntimeMessage({
          type: "UPDATE_SETTINGS",
          payload: { autoPause: nextValue },
        }).catch(() => {});
      },
      onLoadSubtitleFile: adapter.loadExternalSubtitleFile
        ? (content: string) => adapter.loadExternalSubtitleFile!(content)
        : undefined,
    });

    this.overlay.updateSettings(this.settings);
    adapter.setNativeSubtitlesHidden(this.settings.enabled);
    this.stopSubObserver = adapter.onSubtitleChange((cue) => {
      this.overlay?.renderCue(cue);
    });
  }

  private detach(): void {
    this.stopSubObserver?.();
    this.stopSubObserver = null;
    this.overlay?.destroy();
    this.overlay = null;
    this.adapter = null;
  }

  private watchSpaNavigation(): void {
    // Handles YouTube/Netflix client-side navigation, dynamic iframe players, and replaced <video> tags
    setInterval(() => {
      const currentUrl = window.location.href;
      if (currentUrl !== this.lastUrl) {
        this.lastUrl = currentUrl;
        this.attachForCurrentPage();
        return;
      }

      const currentVideo = document.querySelector<HTMLVideoElement>("video");
      if (!this.overlay && currentVideo) {
        this.attachForCurrentPage();
        return;
      }

      if (
        this.overlay &&
        this.lastVideoEl &&
        !this.lastVideoEl.isConnected &&
        currentVideo
      ) {
        this.attachForCurrentPage();
      }
    }, 1200);
  }

  destroy(): void {
    this.detach();
    this.stopSettingsListener?.();
  }
}

const app = new WordLensContentApp();
app.init().catch(() => {});
