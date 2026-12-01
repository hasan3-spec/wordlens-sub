import type { SavedWord, WordLookupResponse } from "../../shared/types";

export interface PopoverCallbacks {
  onPointerEnter: () => void;
  onPointerLeave: () => void;
  onClose: () => void;
  onSaveWord: (payload: Omit<SavedWord, "id" | "savedAt">) => Promise<void>;
}

const SPEAKER_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const BOOKMARK_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
const CHECK_ICON_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>`;

export function speakEnglish(text: string): void {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.95;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speechSynthesis errors in restricted browser environments
  }
}

export class WordPopover {
  readonly element: HTMLDivElement;
  private readonly callbacks: PopoverCallbacks;
  private currentResult: WordLookupResponse | null = null;
  private currentSentence = "";
  private visible = false;

  constructor(callbacks: PopoverCallbacks) {
    this.callbacks = callbacks;
    this.element = document.createElement("div");
    this.element.className = "wl-popover";
    this.element.setAttribute("role", "dialog");
    this.element.setAttribute("aria-live", "polite");
    this.element.dataset.visible = "false";

    this.element.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") {
        this.callbacks.onPointerEnter();
      }
    });

    this.element.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") {
        this.callbacks.onPointerLeave();
      }
    });

    // Prevent clicks/taps inside the popover from toggling video play/pause
    this.element.addEventListener("pointerdown", (e) => e.stopPropagation());
    this.element.addEventListener("click", (e) => e.stopPropagation());
  }

  isVisible(): boolean {
    return this.visible;
  }

  showLoading(word: string, anchorRect: DOMRect, containerRect: DOMRect): void {
    this.visible = true;
    this.currentResult = null;
    this.element.dataset.visible = "true";
    this.element.innerHTML = `
      <div class="wl-pop-header">
        <span class="wl-pop-word"></span>
        <span class="wl-pop-badge wl-pop-loading-badge">Çevriliyor...</span>
      </div>
      <div class="wl-pop-shimmer"></div>
    `;
    const wordEl = this.element.querySelector(".wl-pop-word");
    if (wordEl) wordEl.textContent = word;
    this.positionNear(anchorRect, containerRect);
  }

  showResult(
    result: WordLookupResponse,
    sentence: string,
    anchorRect: DOMRect,
    containerRect: DOMRect,
  ): void {
    this.visible = true;
    this.currentResult = result;
    this.currentSentence = sentence;
    this.element.dataset.visible = "true";

    this.element.innerHTML = `
      <div class="wl-pop-header">
        <div class="wl-pop-title-group">
          <span class="wl-pop-word"></span>
          <span class="wl-pop-pos"></span>
          ${result.level ? `<span class="wl-pop-level"></span>` : ""}
        </div>
        <div class="wl-pop-actions">
          <button type="button" class="wl-icon-btn wl-btn-speak" title="Telaffuzu dinle" aria-label="Telaffuzu dinle">${SPEAKER_ICON_SVG}</button>
          <button type="button" class="wl-icon-btn wl-btn-save" title="Kelimeyi cümlesiyle kaydet" aria-label="Kelimeyi cümlesiyle kaydet">${BOOKMARK_ICON_SVG}</button>
        </div>
      </div>
      <div class="wl-pop-meaning"></div>
      ${result.literalMeaningTr ? `<div class="wl-pop-note"></div>` : ""}
    `;

    const wordEl = this.element.querySelector<HTMLElement>(".wl-pop-word");
    const posEl = this.element.querySelector<HTMLElement>(".wl-pop-pos");
    const levelEl = this.element.querySelector<HTMLElement>(".wl-pop-level");
    const meaningEl = this.element.querySelector<HTMLElement>(".wl-pop-meaning");
    const noteEl = this.element.querySelector<HTMLElement>(".wl-pop-note");

    if (wordEl) wordEl.textContent = result.matchedExpression;
    if (posEl) posEl.textContent = result.partOfSpeech;
    if (levelEl && result.level) levelEl.textContent = result.level;
    if (meaningEl) meaningEl.textContent = result.contextualMeaningTr;
    if (noteEl && result.literalMeaningTr) {
      noteEl.textContent = result.literalMeaningTr;
    }

    const speakBtn = this.element.querySelector<HTMLButtonElement>(".wl-btn-speak");
    speakBtn?.addEventListener("click", (e) => {
      e.stopPropagation();
      speakEnglish(result.matchedExpression);
    });

    const saveBtn = this.element.querySelector<HTMLButtonElement>(".wl-btn-save");
    saveBtn?.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (!this.currentResult || saveBtn.dataset.saved === "true") return;
      saveBtn.disabled = true;
      try {
        await this.callbacks.onSaveWord({
          expression: this.currentResult.matchedExpression,
          meaningTr: this.currentResult.contextualMeaningTr,
          partOfSpeech: this.currentResult.partOfSpeech,
          sentence: this.currentSentence,
          level: this.currentResult.level,
          sourceTitle: document.title || undefined,
          sourceUrl: window.location.href,
        });
        saveBtn.dataset.saved = "true";
        saveBtn.classList.add("wl-saved");
        saveBtn.title = "Kelime defterine kaydedildi";
        saveBtn.innerHTML = CHECK_ICON_SVG;
      } finally {
        saveBtn.disabled = false;
      }
    });

    this.positionNear(anchorRect, containerRect);
  }

  showError(message: string, anchorRect: DOMRect, containerRect: DOMRect): void {
    this.visible = true;
    this.currentResult = null;
    this.element.dataset.visible = "true";
    this.element.innerHTML = `
      <div class="wl-pop-error"></div>
    `;
    const errEl = this.element.querySelector<HTMLElement>(".wl-pop-error");
    if (errEl) errEl.textContent = message;
    this.positionNear(anchorRect, containerRect);
  }

  hide(): void {
    if (!this.visible) return;
    this.visible = false;
    this.currentResult = null;
    this.element.dataset.visible = "false";
  }

  private positionNear(anchorRect: DOMRect, containerRect: DOMRect): void {
    const padding = 12;
    const popWidth = Math.min(340, Math.max(220, containerRect.width - padding * 2));
    this.element.style.maxWidth = `${popWidth}px`;

    // Measure after making visible
    const popRect = this.element.getBoundingClientRect();
    const actualWidth = popRect.width || popWidth;
    const actualHeight = popRect.height || 92;

    const anchorCenterX = anchorRect.left - containerRect.left + anchorRect.width / 2;
    let left = anchorCenterX - actualWidth / 2;
    left = Math.max(
      padding,
      Math.min(left, containerRect.width - actualWidth - padding),
    );

    // Prefer above the subtitle line; flip below if too close to top edge
    const spaceAbove = anchorRect.top - containerRect.top;
    let top = spaceAbove - actualHeight - 12;
    if (top < padding) {
      top = anchorRect.bottom - containerRect.top + 10;
    }

    this.element.style.left = `${Math.round(left)}px`;
    this.element.style.top = `${Math.round(top)}px`;
  }
}
