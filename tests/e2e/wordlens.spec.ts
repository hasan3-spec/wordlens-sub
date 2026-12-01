import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const fixtureUrl = `file://${path.resolve(__dirname, "../fixtures/player.html")}`;

test.describe("WordLens Sub E2E — Desktop Hover & Tablet Touch", () => {
  test("desktop mouse hover shows contextual phrasal verb meaning and keeps card pinned while subtitle flows", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(fixtureUrl);

    await page.evaluate(() => {
      window.__WORDLENS_HARNESS__?.pushCue(
        "I can't put up with this nonsense anymore.",
      );
    });

    const host = page.locator("#wordlens-sub-host");
    const putWord = host.locator('.wl-word[data-word="put"]');
    await expect(putWord).toBeVisible();

    // Hover over "put" with desktop mouse
    await putWord.hover();

    const popover = host.locator(".wl-popover");
    await expect(popover).toHaveAttribute("data-visible", "true", {
      timeout: 3000,
    });
    await expect(popover.locator(".wl-pop-word")).toHaveText("put up with");
    await expect(popover.locator(".wl-pop-meaning")).toContainText(
      "tahammül etmek",
    );

    // Verify all 3 words of the phrasal verb are highlighted simultaneously
    await expect(host.locator(".wl-word.wl-phrase-match")).toHaveCount(3);

    // Default flowing mode: video must NOT have been paused
    const isPaused = await page.evaluate(
      () => (document.getElementById("test-video") as HTMLVideoElement).paused,
    );
    expect(isPaused).toBe(false);

    // Advance subtitle to a new English sentence while user is reading the card
    await page.evaluate(() => {
      window.__WORDLENS_HARNESS__?.pushCue("She was reluctant to leave tonight.");
    });

    // New English subtitle flows underneath, while previous meaning card stays pinned!
    await expect(host.locator('.wl-word[data-word="reluctant"]')).toBeVisible();
    await expect(popover).toHaveAttribute("data-visible", "true");
    await expect(popover.locator(".wl-pop-word")).toHaveText("put up with");
  });

  test("auto-pause toggle pauses video on hover and resumes when mouse leaves", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(fixtureUrl);

    await page.evaluate(() => {
      window.__WORDLENS_HARNESS__?.pushCue("She was reluctant to leave tonight.");
    });

    const host = page.locator("#wordlens-sub-host");
    const autoPauseBtn = host.locator(".wl-pill-btn").first();
    await autoPauseBtn.click();
    await expect(autoPauseBtn).toHaveAttribute("aria-pressed", "true");

    const reluctantWord = host.locator('.wl-word[data-word="reluctant"]');
    await reluctantWord.hover();

    const popover = host.locator(".wl-popover");
    await expect(popover).toHaveAttribute("data-visible", "true");
    await expect(popover.locator(".wl-pop-meaning")).toContainText("isteksiz");

    const pausedWhileHover = await page.evaluate(
      () => (document.getElementById("test-video") as HTMLVideoElement).paused,
    );
    expect(pausedWhileHover).toBe(true);

    // Move mouse away to empty top-left corner -> should close popover and resume video
    await page.mouse.move(10, 10);
    await expect(popover).toHaveAttribute("data-visible", "false", {
      timeout: 2000,
    });

    const pausedAfterLeave = await page.evaluate(
      () => (document.getElementById("test-video") as HTMLVideoElement).paused,
    );
    expect(pausedAfterLeave).toBe(false);
  });

  test("tablet touch tap shows idiom meaning within viewport, saves word with sentence, and closes on outside tap", async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 820, height: 1180 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.goto(fixtureUrl);

    await page.evaluate(() => {
      window.__WORDLENS_HARNESS__?.pushCue(
        "Break a leg tonight, you deserve the truth!",
      );
    });

    const host = page.locator("#wordlens-sub-host");
    const legWord = host.locator('.wl-word[data-word="leg"]');
    await expect(legWord).toBeVisible();

    // Tap word on touch screen
    await legWord.tap();

    const popover = host.locator(".wl-popover");
    await expect(popover).toHaveAttribute("data-visible", "true");
    await expect(popover.locator(".wl-pop-word")).toHaveText("break a leg");
    await expect(popover.locator(".wl-pop-meaning")).toContainText("bol şans");

    // Verify popover fits inside viewport bounds on tablet screen
    const box = await popover.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(820);

    // Tap pronunciation and save icons
    await popover.locator(".wl-btn-speak").tap();
    const saveBtn = popover.locator(".wl-btn-save");
    await saveBtn.tap();
    await expect(saveBtn).toHaveAttribute("data-saved", "true");

    const savedWords = await page.evaluate(
      () => window.__WORDLENS_HARNESS__?.savedWords ?? [],
    );
    expect(savedWords).toHaveLength(1);
    expect(savedWords[0].expression).toBe("break a leg");
    expect(savedWords[0].sentence).toContain("Break a leg tonight");

    // Tap outside on empty player area -> popover closes
    await page.touchscreen.tap(30, 30);
    await expect(popover).toHaveAttribute("data-visible", "false");

    await context.close();
  });

  test("loads external SRT file and serves repeat lookups from cache", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(fixtureUrl);

    const cueCount = await page.evaluate(() => {
      const srt = `1
00:00:01,000 --> 00:00:05,000
We must figure out the mystery before dawn.
`;
      return window.__WORDLENS_HARNESS__?.loadSrt(srt) ?? 0;
    });
    expect(cueCount).toBe(1);

    const host = page.locator("#wordlens-sub-host");
    const figureWord = host.locator('.wl-word[data-word="figure"]');
    await expect(figureWord).toBeVisible();

    // First lookup -> hits provider
    await figureWord.click();
    const popover = host.locator(".wl-popover");
    await expect(popover.locator(".wl-pop-word")).toHaveText("figure out");

    // Close and look up again -> must be served from cache (lookupCount remains 1)
    await page.keyboard.press("Escape");
    await expect(popover).toHaveAttribute("data-visible", "false");

    await figureWord.click();
    await expect(popover.locator(".wl-pop-word")).toHaveText("figure out");

    const lookupCount = await page.evaluate(
      () => window.__WORDLENS_HARNESS__?.lookupCount ?? -1,
    );
    expect(lookupCount).toBe(1);
  });

  test("captures DOM captions from embedded web movie players (e.g., JWPlayer / Video.js)", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(fixtureUrl);

    // Simulate a movie player injecting JWPlayer-style DOM captions dynamically
    await page.evaluate(() => {
      const captions = document.createElement("div");
      captions.className = "jw-captions";
      const cue = document.createElement("div");
      cue.className = "jw-text-track-cue";
      cue.textContent = "Never give up on the truth.";
      captions.appendChild(cue);
      document.getElementById("player-shell")?.appendChild(captions);
    });

    const host = page.locator("#wordlens-sub-host");
    const giveWord = host.locator('.wl-word[data-word="give"]');
    await expect(giveWord).toBeVisible({ timeout: 3000 });

    await giveWord.hover();
    const popover = host.locator(".wl-popover");
    await expect(popover).toHaveAttribute("data-visible", "true", {
      timeout: 3000,
    });
    await expect(popover.locator(".wl-pop-word")).toHaveText("give up");
    await expect(popover.locator(".wl-pop-meaning")).toContainText("pes etmek");
  });

  test("fast-speech controls: 3s rewind, playback speed toggle (0.85x/0.75x), and previous line recall", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(fixtureUrl);

    await page.evaluate(() => {
      const video = document.getElementById("test-video") as HTMLVideoElement;
      video.currentTime = 10.0;
      window.__WORDLENS_HARNESS__?.pushCue("I can't put up with this.");
      window.__WORDLENS_HARNESS__?.pushCue("She was reluctant to leave.");
    });

    const host = page.locator("#wordlens-sub-host");

    // 1. Rewind 3 seconds
    await host.locator('[data-action="rewind"]').click();
    const timeAfterRewind = await page.evaluate(
      () => (document.getElementById("test-video") as HTMLVideoElement).currentTime,
    );
    expect(timeAfterRewind).toBeCloseTo(7.0, 1);

    // 2. Speed cycle 1.0x -> 0.85x -> 0.75x
    const speedBtn = host.locator('[data-action="speed"]');
    await expect(speedBtn).toHaveText("1.0x");
    await speedBtn.click();
    await expect(speedBtn).toHaveText("0.85x");
    const rate85 = await page.evaluate(
      () => (document.getElementById("test-video") as HTMLVideoElement).playbackRate,
    );
    expect(rate85).toBeCloseTo(0.85, 2);

    await speedBtn.click();
    await expect(speedBtn).toHaveText("0.75x");

    // 3. Recall previous line button restores missed subtitle
    await host.locator('[data-action="prev-cue"]').click();
    await expect(host.locator('.wl-word[data-word="put"]')).toBeVisible();
  });
});
