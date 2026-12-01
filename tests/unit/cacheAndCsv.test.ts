import { describe, expect, it, vi } from "vitest";
import { buildCacheKey, LookupCache } from "../../src/background/cache";
import { PlaybackController } from "../../src/content/ui/playbackController";
import { exportSavedWordsToCsv } from "../../src/shared/csv";

describe("LookupCache", () => {
  it("stores and retrieves entries normalized by word + sentence", async () => {
    const cache = new LookupCache();
    const k1 = buildCacheKey("Reluctant", 2, "She  was reluctant to leave.");
    const k2 = buildCacheKey("reluctant", 2, "she was reluctant to leave.");
    expect(k1).toBe(k2);

    expect(await cache.get(k1)).toBeNull();
    await cache.set(k1, {
      matchedExpression: "reluctant",
      matchedWordIndices: [2],
      partOfSpeech: "sıfat",
      contextualMeaningTr: "isteksiz",
      level: "B2",
    });

    const hit = await cache.get(k2);
    expect(hit?.fromCache).toBe(true);
    expect(hit?.contextualMeaningTr).toBe("isteksiz");

    await cache.clear();
    expect(await cache.get(k2)).toBeNull();
  });
});

describe("exportSavedWordsToCsv", () => {
  it("includes UTF-8 BOM and properly escapes commas and quotes", () => {
    const csv = exportSavedWordsToCsv([
      {
        id: "1",
        expression: "put up with",
        meaningTr: "tahammül etmek, katlanmak",
        partOfSpeech: "phrasal verb",
        sentence: 'He said, "I can\'t put up with this!"',
        level: "B2",
        sourceTitle: "Test Dizisi - Bölüm 1",
        savedAt: 1700000000000,
      },
    ]);

    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"tahammül etmek, katlanmak"');
    expect(csv).toContain('""I can\'t put up with this!""');
    expect(csv).toContain("Test Dizisi - Bölüm 1");
  });
});

describe("PlaybackController", () => {
  it("only resumes playback if the extension itself paused the video", () => {
    const ctrl = new PlaybackController();
    let paused = false;
    const mockVideo = {
      get paused() {
        return paused;
      },
      pause: vi.fn(() => {
        paused = true;
      }),
      play: vi.fn(() => {
        paused = false;
        return Promise.resolve();
      }),
    } as unknown as HTMLVideoElement;

    // Auto-pause enabled while playing -> pauses & resumes
    ctrl.onLookupOpen(mockVideo, true);
    expect(mockVideo.pause).toHaveBeenCalledTimes(1);
    expect(ctrl.isPausedByExtension()).toBe(true);

    ctrl.onLookupClose(mockVideo);
    expect(mockVideo.play).toHaveBeenCalledTimes(1);
    expect(ctrl.isPausedByExtension()).toBe(false);

    // User already paused manually -> extension must NOT force resume
    paused = true;
    ctrl.onLookupOpen(mockVideo, true);
    expect(mockVideo.pause).toHaveBeenCalledTimes(1);
    ctrl.onLookupClose(mockVideo);
    expect(mockVideo.play).toHaveBeenCalledTimes(1);
  });
});
