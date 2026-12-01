import type {
  SavedWord,
  UserSettings,
  WordLookupRequest,
  WordLookupResponse,
} from "../../shared/types";
import type { SubtitleCue } from "../adapters/adapter";
import { PlaybackController } from "./playbackController";
import { WordPopover } from "./popover";
import { tokenizeSubtitle } from "./tokenizer";

export interface OverlayDependencies {
  getVideo: () => HTMLVideoElement | null;
  getMountTarget: () => HTMLElement;
  lookupWord: (req: WordLookupRequest) => Promise<WordLookupResponse>;
  saveWord: (payload: Omit<SavedWord, "id" | "savedAt">) => Promise<void>;
  onToggleAutoPause: (nextValue: boolean) => void;
  onLoadSubtitleFile?: (content: string) => number;
}

const OVERLAY_STYLES = `
  :host {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 2147483640;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
    user-select: none;
    -webkit-user-select: none;
  }

  :host(.wl-fullscreen) {
    position: fixed !important;
    inset: 0 !important;
    width: 100vw !important;
    height: 100vh !important;
    z-index: 2147483647 !important;
  }

  .wl-root {
    position: relative;
    width: 100%;
    height: 100%;
    pointer-events: none;
    overflow: hidden;
  }

  .wl-subtitle-dock {
    position: absolute;
    left: 50%;
    bottom: 9%;
    transform: translateX(-50%);
    max-width: min(92%, 960px);
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    pointer-events: none;
  }

  .wl-subtitle-box {
    pointer-events: auto;
    background: rgba(12, 14, 22, 0.78);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.14);
    border-radius: 12px;
    padding: 8px 16px;
    color: #f8fafc;
    font-size: var(--wl-font-size, 26px);
    line-height: 1.42;
    font-weight: 500;
    text-align: center;
    text-shadow: 0 2px 6px rgba(0, 0, 0, 0.75);
    box-shadow: 0 8px 28px rgba(0, 0, 0, 0.45);
    white-space: pre-wrap;
    touch-action: manipulation;
  }

  .wl-subtitle-box:empty {
    display: none;
  }

  .wl-word {
    display: inline-block;
    padding: 4px 3px;
    margin: -4px -2px;
    border-radius: 6px;
    cursor: pointer;
    transition: background-color 0.14s ease, color 0.14s ease;
    -webkit-tap-highlight-color: transparent;
  }

  .wl-word:hover,
  .wl-word.wl-active {
    background: rgba(56, 189, 248, 0.28);
    color: #e0f2fe;
  }

  .wl-word.wl-phrase-match {
    background: rgba(99, 102, 241, 0.42);
    color: #ffffff;
    box-shadow: inset 0 -2px 0 #38bdf8;
  }

  .wl-mini-bar {
    pointer-events: auto;
    display: flex;
    align-items: center;
    gap: 6px;
    opacity: 0.35;
    transition: opacity 0.2s ease;
  }

  .wl-subtitle-dock:hover .wl-mini-bar,
  .wl-mini-bar:focus-within {
    opacity: 1;
  }

  .wl-pill-btn {
    appearance: none;
    border: 1px solid rgba(255, 255, 255, 0.16);
    background: rgba(15, 23, 42, 0.78);
    color: #cbd5e1;
    font-size: 11px;
    font-weight: 600;
    padding: 4px 9px;
    border-radius: 999px;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
  }

  .wl-pill-btn:hover {
    background: rgba(30, 41, 59, 0.95);
    color: #ffffff;
  }

  .wl-pill-btn[aria-pressed="true"] {
    background: rgba(14, 165, 233, 0.28);
    border-color: rgba(56, 189, 248, 0.65);
    color: #e0f2fe;
  }

  .wl-popover {
    position: absolute;
    pointer-events: auto;
    min-width: 220px;
    max-width: 340px;
    background: rgba(15, 23, 42, 0.96);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(56, 189, 248, 0.35);
    border-radius: 14px;
    padding: 12px 14px;
    color: #f8fafc;
    box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);
    opacity: 0;
    transform: translateY(6px);
    transition: opacity 0.15s ease, transform 0.15s ease;
    z-index: 20;
  }

  .wl-popover[data-visible="true"] {
    opacity: 1;
    transform: translateY(0);
  }

  .wl-popover[data-visible="false"] {
    pointer-events: none;
    visibility: hidden;
  }

  .wl-pop-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 6px;
  }

  .wl-pop-title-group {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 6px;
  }

  .wl-pop-word {
    font-size: 16px;
    font-weight: 700;
    color: #38bdf8;
    letter-spacing: 0.01em;
  }

  .wl-pop-pos {
    font-size: 11px;
    font-weight: 600;
    color: #cbd5e1;
    background: rgba(148, 163, 184, 0.2);
    padding: 2px 7px;
    border-radius: 999px;
  }

  .wl-pop-level {
    font-size: 11px;
    font-weight: 700;
    color: #a5f3fc;
    background: rgba(6, 182, 212, 0.22);
    border: 1px solid rgba(34, 211, 238, 0.35);
    padding: 1px 6px;
    border-radius: 6px;
  }

  .wl-pop-loading-badge {
    font-size: 11px;
    color: #94a3b8;
  }

  .wl-pop-actions {
    display: flex;
    align-items: center;
    gap: 4px;
    flex-shrink: 0;
  }

  .wl-icon-btn {
    appearance: none;
    border: 1px solid rgba(255, 255, 255, 0.14);
    background: rgba(30, 41, 59, 0.8);
    color: #e2e8f0;
    width: 30px;
    height: 30px;
    border-radius: 8px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
    touch-action: manipulation;
  }

  .wl-icon-btn:hover {
    background: rgba(56, 189, 248, 0.24);
    border-color: rgba(56, 189, 248, 0.55);
    color: #ffffff;
  }

  .wl-icon-btn.wl-saved {
    background: rgba(16, 185, 129, 0.25);
    border-color: rgba(52, 211, 153, 0.65);
    color: #6ee7b7;
  }

  .wl-pop-meaning {
    font-size: 15px;
    font-weight: 600;
    color: #ffffff;
    line-height: 1.35;
  }

  .wl-pop-note {
    margin-top: 6px;
    font-size: 12px;
    color: #94a3b8;
    line-height: 1.35;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    padding-top: 6px;
  }

  .wl-pop-error {
    font-size: 13px;
    color: #fca5a5;
    line-height: 1.4;
  }

  .wl-pop-shimmer {
    height: 16px;
    width: 78%;
    border-radius: 6px;
    background: linear-gradient(90deg, rgba(255,255,255,0.08) 25%, rgba(255,255,255,0.2) 50%, rgba(255,255,255,0.08) 75%);
    background-size: 200% 100%;
    animation: wl-shimmer 1.1s infinite linear;
  }

  @keyframes wl-shimmer {
    from { background-position: 200% 0; }
    to { background-position: -200% 0; }
  }

  @media (pointer: coarse) {
    .wl-word {
      padding: 6px 4px;
      margin: -4px -2px;
    }
    .wl-mini-bar {
      opacity: 0.78;
    }
    .wl-icon-btn {
      width: 36px;
      height: 36px;
    }
  }
`;

export class SubtitleOverlay {
  private readonly host: HTMLDivElement;
  private readonly shadow: ShadowRoot;
  private readonly root: HTMLDivElement;
  private readonly subtitleBox: HTMLDivElement;
  private readonly autoPauseBtn: HTMLButtonElement;
  private readonly rewindBtn: HTMLButtonElement;
  private readonly speedBtn: HTMLButtonElement;
  private readonly prevCueBtn: HTMLButtonElement;
  private readonly fileInput: HTMLInputElement;
  private readonly popover: WordPopover;
  private readonly playback = new PlaybackController();
  private readonly deps: OverlayDependencies;

  private settings: UserSettings;
  private currentCue: SubtitleCue | null = null;
  private prevSentence = "";
  private playbackSpeeds = [1.0, 0.85, 0.75];
  private speedIndex = 0;
  private activeLookupSeq = 0;
  private hoverTimer: ReturnType<typeof setTimeout> | null = null;
  private closeTimer: ReturnType<typeof setTimeout> | null = null;
  private isPointerOnPopover = false;
  private isPointerOnWord = false;
  private isPointerOnSubtitleBox = false;
  private activeInteractionMode: "mouse" | "touch" = "mouse";
  private lastAnchorRect: DOMRect | null = null;
  private destroyed = false;

  constructor(settings: UserSettings, deps: OverlayDependencies) {
    this.settings = { ...settings };
    this.deps = deps;

    this.host = document.createElement("div");
    this.host.id = "wordlens-sub-host";
    this.shadow = this.host.attachShadow({ mode: "open" });

    const styleEl = document.createElement("style");
    styleEl.textContent = OVERLAY_STYLES;
    this.shadow.appendChild(styleEl);

    this.root = document.createElement("div");
    this.root.className = "wl-root";

    const dock = document.createElement("div");
    dock.className = "wl-subtitle-dock";

    this.subtitleBox = document.createElement("div");
    this.subtitleBox.className = "wl-subtitle-box";
    this.subtitleBox.style.setProperty("--wl-font-size", `${settings.fontSizePx}px`);

    // Instant auto-pause as soon as mouse enters the subtitle box (prevents fast lines slipping away)
    this.subtitleBox.addEventListener("pointerenter", (e) => {
      if (e.pointerType !== "mouse") return;
      this.isPointerOnSubtitleBox = true;
      this.clearCloseTimer();
      if (this.settings.enabled && this.settings.autoPause) {
        this.playback.onLookupOpen(this.deps.getVideo(), true);
      }
    });

    this.subtitleBox.addEventListener("pointerleave", (e) => {
      if (e.pointerType !== "mouse") return;
      this.isPointerOnSubtitleBox = false;
      this.scheduleCloseAfterMouseLeave();
    });

    const miniBar = document.createElement("div");
    miniBar.className = "wl-mini-bar";

    this.autoPauseBtn = document.createElement("button");
    this.autoPauseBtn.type = "button";
    this.autoPauseBtn.className = "wl-pill-btn";
    this.autoPauseBtn.dataset.action = "autopause";
    this.updateAutoPauseButton();
    this.autoPauseBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.autoPauseBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const next = !this.settings.autoPause;
      this.settings.autoPause = next;
      this.updateAutoPauseButton();
      this.deps.onToggleAutoPause(next);
    });
    miniBar.appendChild(this.autoPauseBtn);

    // Quick 3-second rewind for missed fast dialogue
    this.rewindBtn = document.createElement("button");
    this.rewindBtn.type = "button";
    this.rewindBtn.className = "wl-pill-btn";
    this.rewindBtn.dataset.action = "rewind";
    this.rewindBtn.textContent = "↺ 3sn";
    this.rewindBtn.title = "Son cümleyi tekrar dinlemek için 3 saniye geri sar";
    this.rewindBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.rewindBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const video = this.deps.getVideo();
      if (video) {
        video.currentTime = Math.max(0, video.currentTime - 3);
      }
    });
    miniBar.appendChild(this.rewindBtn);

    // Quick previous sentence recall button
    this.prevCueBtn = document.createElement("button");
    this.prevCueBtn.type = "button";
    this.prevCueBtn.className = "wl-pill-btn";
    this.prevCueBtn.dataset.action = "prev-cue";
    this.prevCueBtn.textContent = "‹ Önceki";
    this.prevCueBtn.title = "Az önce geçen İngilizce satırı geri getir";
    this.prevCueBtn.style.display = "none";
    this.prevCueBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.prevCueBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (!this.prevSentence) return;
      const recalled = this.prevSentence;
      this.playback.onLookupOpen(this.deps.getVideo(), true);
      this.renderCue({ id: `recalled-${Date.now()}`, text: recalled }, true);
    });
    miniBar.appendChild(this.prevCueBtn);

    // Quick playback speed toggle (1.0x -> 0.85x -> 0.75x)
    this.speedBtn = document.createElement("button");
    this.speedBtn.type = "button";
    this.speedBtn.className = "wl-pill-btn";
    this.speedBtn.dataset.action = "speed";
    this.speedBtn.textContent = "1.0x";
    this.speedBtn.title = "Oynatma hızını değiştir (1.0x / 0.85x / 0.75x)";
    this.speedBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.speedBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.speedIndex = (this.speedIndex + 1) % this.playbackSpeeds.length;
      const rate = this.playbackSpeeds[this.speedIndex];
      const video = this.deps.getVideo();
      if (video) {
        video.playbackRate = rate;
      }
      this.speedBtn.textContent = `${rate.toFixed(rate === 1 ? 1 : 2)}x`;
      this.speedBtn.setAttribute("aria-pressed", String(rate !== 1.0));
    });
    miniBar.appendChild(this.speedBtn);

    this.fileInput = document.createElement("input");
    this.fileInput.type = "file";
    this.fileInput.accept = ".srt,.vtt,text/vtt";
    this.fileInput.style.display = "none";

    if (this.deps.onLoadSubtitleFile) {
      const loadBtn = document.createElement("button");
      loadBtn.type = "button";
      loadBtn.className = "wl-pill-btn";
      loadBtn.textContent = "SRT/VTT Yükle";
      loadBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
      loadBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.fileInput.click();
      });
      this.fileInput.addEventListener("change", async () => {
        const file = this.fileInput.files?.[0];
        if (!file || !this.deps.onLoadSubtitleFile) return;
        const text = await file.text();
        const count = this.deps.onLoadSubtitleFile(text);
        loadBtn.textContent = count > 0 ? `SRT (${count})` : "SRT/VTT Yükle";
        this.fileInput.value = "";
      });
      miniBar.appendChild(loadBtn);
      miniBar.appendChild(this.fileInput);
    }

    dock.appendChild(this.subtitleBox);
    dock.appendChild(miniBar);

    this.popover = new WordPopover({
      onPointerEnter: () => {
        this.isPointerOnPopover = true;
        this.clearCloseTimer();
      },
      onPointerLeave: () => {
        this.isPointerOnPopover = false;
        this.scheduleCloseAfterMouseLeave();
      },
      onClose: () => this.closePopover(),
      onSaveWord: (payload) => this.deps.saveWord(payload),
    });

    this.root.appendChild(dock);
    this.root.appendChild(this.popover.element);
    this.shadow.appendChild(this.root);

    this.mount();
    document.addEventListener("fullscreenchange", this.handleFullscreenChange);
    document.addEventListener(
      "webkitfullscreenchange",
      this.handleFullscreenChange as EventListener,
    );
    document.addEventListener("pointerdown", this.handleOutsidePointerDown, true);
    document.addEventListener("keydown", this.handleKeyDown);
  }

  private updateAutoPauseButton(): void {
    this.autoPauseBtn.setAttribute("aria-pressed", String(this.settings.autoPause));
    this.autoPauseBtn.textContent = this.settings.autoPause
      ? "Oto-Duraklat: Açık"
      : "Oto-Duraklat: Kapalı";
  }

  mount(): void {
    if (this.destroyed) return;
    const fsEl =
      document.fullscreenElement ??
      (document as Document & { webkitFullscreenElement?: Element | null })
        .webkitFullscreenElement ??
      null;
    const isFullscreen = Boolean(fsEl);
    this.host.classList.toggle("wl-fullscreen", isFullscreen);

    let target = this.deps.getMountTarget();
    if (target.tagName === "VIDEO") {
      target = target.parentElement ?? document.body;
    }

    if (this.host.parentElement !== target) {
      if (!isFullscreen && target !== document.body) {
        const style = window.getComputedStyle(target);
        if (style.position === "static") {
          target.style.position = "relative";
        }
      }
      target.appendChild(this.host);
    }
  }

  updateSettings(next: UserSettings): void {
    this.settings = { ...next };
    this.subtitleBox.style.setProperty("--wl-font-size", `${next.fontSizePx}px`);
    this.host.style.display = next.enabled ? "" : "none";
    this.updateAutoPauseButton();
    if (!next.enabled) {
      this.closePopover();
    }
  }

  /**
   * Updates the flowing English subtitle line.
   * Notice: In flowing mode (autoPause=false), updating the subtitle DOES NOT
   * destroy an actively pinned popover card — the user finishes reading while
   * subtitles continue flowing cleanly underneath!
   */
  renderCue(cue: SubtitleCue | null, isRecalled = false): void {
    if (this.destroyed) return;
    if (!this.host.isConnected) {
      this.mount();
    }
    const sentenceChanged = this.currentCue?.text !== cue?.text;
    if (!isRecalled && this.currentCue?.text && sentenceChanged) {
      this.prevSentence = this.currentCue.text;
      this.prevCueBtn.style.display = "";
    }
    this.currentCue = cue;

    // When subtitle advances in flowing mode, keep card briefly pinned then auto-close
    if (
      sentenceChanged &&
      this.popover.isVisible() &&
      !this.settings.autoPause &&
      !this.isPointerOnPopover
    ) {
      this.isPointerOnWord = false;
      this.schedulePinnedAutoClose();
    }

    this.subtitleBox.innerHTML = "";
    if (!cue || !cue.text.trim()) {
      return;
    }

    const tokens = tokenizeSubtitle(cue.text);
    const fragment = document.createDocumentFragment();

    for (const token of tokens) {
      if (!token.isWord) {
        fragment.appendChild(document.createTextNode(token.text));
        continue;
      }

      const span = document.createElement("span");
      span.className = "wl-word";
      span.textContent = token.text;
      span.dataset.wordIndex = String(token.wordIndex);
      span.dataset.word = token.text;

      // Desktop mouse hover
      span.addEventListener("pointerenter", (e) => {
        if (e.pointerType !== "mouse") return;
        this.isPointerOnWord = true;
        this.activeInteractionMode = "mouse";
        this.clearHoverTimer();
        this.clearCloseTimer();
        this.hoverTimer = setTimeout(() => {
          this.triggerLookup(span, token.text, token.wordIndex, cue.text, "mouse");
        }, this.settings.hoverDelayMs);
      });

      span.addEventListener("pointerleave", (e) => {
        if (e.pointerType !== "mouse") return;
        this.isPointerOnWord = false;
        this.clearHoverTimer();
        this.scheduleCloseAfterMouseLeave();
      });

      // Tablet / touch tap (also supports mouse click for immediate lookup)
      span.addEventListener("pointerdown", (e) => {
        e.stopPropagation();
        if (e.pointerType === "touch" || e.pointerType === "pen") {
          e.preventDefault();
          this.activeInteractionMode = "touch";
          this.clearHoverTimer();
          this.clearCloseTimer();
          this.triggerLookup(span, token.text, token.wordIndex, cue.text, "touch");
        }
      });

      span.addEventListener("click", (e) => {
        e.stopPropagation();
        // Mouse click forces instant lookup without waiting hoverDelayMs
        if (this.activeInteractionMode === "mouse") {
          this.clearHoverTimer();
          this.triggerLookup(span, token.text, token.wordIndex, cue.text, "mouse");
        }
      });

      fragment.appendChild(span);
    }

    this.subtitleBox.appendChild(fragment);
  }

  private async triggerLookup(
    anchorEl: HTMLElement,
    word: string,
    wordIndex: number,
    sentence: string,
    mode: "mouse" | "touch",
  ): Promise<void> {
    if (!this.settings.enabled || this.destroyed) return;

    const seq = ++this.activeLookupSeq;
    this.highlightWords([wordIndex], "wl-active");

    const anchorRect = anchorEl.getBoundingClientRect();
    const containerRect = this.root.getBoundingClientRect();
    this.lastAnchorRect = anchorRect;

    this.playback.onLookupOpen(this.deps.getVideo(), this.settings.autoPause);
    this.popover.showLoading(word, anchorRect, containerRect);

    try {
      const result = await this.deps.lookupWord({
        word,
        wordIndex,
        sentence,
        prevSentence: this.prevSentence || undefined,
      });

      if (seq !== this.activeLookupSeq || this.destroyed) return;

      // Highlight full phrasal verb / idiom if the same sentence is still displayed
      if (this.currentCue?.text === sentence) {
        this.highlightWords(result.matchedWordIndices, "wl-phrase-match");
      }

      const freshContainer = this.root.getBoundingClientRect();
      const freshAnchor = anchorEl.isConnected
        ? anchorEl.getBoundingClientRect()
        : this.lastAnchorRect ?? anchorRect;

      this.popover.showResult(result, sentence, freshAnchor, freshContainer);

      // In flowing mode (not auto-paused), pin card for pinDurationMs on touch
      // or when mouse is not actively hovering over word/popover
      if (!this.settings.autoPause) {
        if (mode === "touch" || (!this.isPointerOnWord && !this.isPointerOnPopover)) {
          this.schedulePinnedAutoClose();
        }
      }
    } catch (err) {
      if (seq !== this.activeLookupSeq || this.destroyed) return;
      const msg =
        err instanceof Error ? err.message : "Kelime anlamı alınamadı.";
      this.popover.showError(
        msg,
        this.lastAnchorRect ?? anchorRect,
        this.root.getBoundingClientRect(),
      );
      if (!this.settings.autoPause) {
        this.schedulePinnedAutoClose();
      }
    }
  }

  private highlightWords(indices: number[], className: string): void {
    const indexSet = new Set(indices);
    const spans = this.subtitleBox.querySelectorAll<HTMLElement>(".wl-word");
    spans.forEach((el) => {
      el.classList.remove("wl-active", "wl-phrase-match");
      const idx = Number(el.dataset.wordIndex);
      if (indexSet.has(idx)) {
        el.classList.add(className);
      }
    });
  }

  private clearHighlights(): void {
    const spans = this.subtitleBox.querySelectorAll<HTMLElement>(".wl-word");
    spans.forEach((el) => el.classList.remove("wl-active", "wl-phrase-match"));
  }

  private scheduleCloseAfterMouseLeave(): void {
    this.clearCloseTimer();
    const delay = this.settings.autoPause ? 220 : 550;
    this.closeTimer = setTimeout(() => {
      if (
        !this.isPointerOnPopover &&
        !this.isPointerOnWord &&
        !this.isPointerOnSubtitleBox
      ) {
        this.closePopover();
      }
    }, delay);
  }

  private schedulePinnedAutoClose(): void {
    this.clearCloseTimer();
    this.closeTimer = setTimeout(() => {
      if (!this.isPointerOnPopover) {
        this.closePopover();
      }
    }, this.settings.pinDurationMs);
  }

  closePopover(): void {
    this.clearHoverTimer();
    this.clearCloseTimer();
    this.activeLookupSeq += 1;
    this.popover.hide();
    this.clearHighlights();
    this.playback.onLookupClose(this.deps.getVideo());
  }

  private clearHoverTimer(): void {
    if (this.hoverTimer !== null) {
      clearTimeout(this.hoverTimer);
      this.hoverTimer = null;
    }
  }

  private clearCloseTimer(): void {
    if (this.closeTimer !== null) {
      clearTimeout(this.closeTimer);
      this.closeTimer = null;
    }
  }

  private readonly handleFullscreenChange = (): void => {
    this.mount();
  };

  private readonly handleOutsidePointerDown = (e: PointerEvent): void => {
    if (!this.popover.isVisible()) return;
    const path = e.composedPath();
    if (path.includes(this.popover.element) || path.includes(this.subtitleBox)) {
      return;
    }
    this.closePopover();
  };

  private readonly handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === "Escape" && this.popover.isVisible()) {
      this.closePopover();
    }
  };

  destroy(): void {
    this.destroyed = true;
    this.closePopover();
    this.playback.reset();
    document.removeEventListener("fullscreenchange", this.handleFullscreenChange);
    document.removeEventListener(
      "webkitfullscreenchange",
      this.handleFullscreenChange as EventListener,
    );
    document.removeEventListener("pointerdown", this.handleOutsidePointerDown, true);
    document.removeEventListener("keydown", this.handleKeyDown);
    this.host.remove();
  }
}
