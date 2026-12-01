export interface SubtitleCue {
  id: string;
  text: string;
  startTime?: number;
  endTime?: number;
}

export interface SiteAdapter {
  readonly name: string;
  matches(url: URL): boolean;
  getVideoElement(): HTMLVideoElement | null;
  getOverlayMountTarget(): HTMLElement;
  onSubtitleChange(callback: (cue: SubtitleCue | null) => void): () => void;
  setNativeSubtitlesHidden(hidden: boolean): void;
  loadExternalSubtitleFile?(content: string): number;
}
