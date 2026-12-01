/**
 * Manages optional auto-pause without fighting the user's own manual play/pause.
 */
export class PlaybackController {
  private pausedByExtension = false;

  onLookupOpen(video: HTMLVideoElement | null, autoPause: boolean): void {
    if (!video || !autoPause) return;
    if (!video.paused) {
      video.pause();
      this.pausedByExtension = true;
    }
  }

  onLookupClose(video: HTMLVideoElement | null): void {
    if (!video) {
      this.pausedByExtension = false;
      return;
    }
    if (this.pausedByExtension) {
      this.pausedByExtension = false;
      const playPromise = video.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {
          // Ignore autoplay restriction errors in synthetic environments
        });
      }
    }
  }

  reset(): void {
    this.pausedByExtension = false;
  }

  isPausedByExtension(): boolean {
    return this.pausedByExtension;
  }
}
