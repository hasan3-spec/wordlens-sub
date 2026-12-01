import { cleanSubtitleText } from "../ui/tokenizer";
import type { SubtitleCue } from "./adapter";

export interface TimedSubtitleCue extends SubtitleCue {
  startTime: number;
  endTime: number;
}

function parseTimestamp(raw: string): number | null {
  const cleaned = raw.trim().replace(",", ".");
  const parts = cleaned.split(":");
  if (parts.length === 3) {
    const hours = Number(parts[0]);
    const mins = Number(parts[1]);
    const secs = Number(parts[2]);
    if ([hours, mins, secs].some(Number.isNaN)) return null;
    return hours * 3600 + mins * 60 + secs;
  }
  if (parts.length === 2) {
    const mins = Number(parts[0]);
    const secs = Number(parts[1]);
    if ([mins, secs].some(Number.isNaN)) return null;
    return mins * 60 + secs;
  }
  return null;
}

/**
 * Parses both SRT and WebVTT subtitle files into sorted timed cues.
 */
export function parseSubtitleFile(content: string): TimedSubtitleCue[] {
  const normalized = content
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .trim();

  if (!normalized) return [];

  const blocks = normalized.split(/\n{2,}/);
  const cues: TimedSubtitleCue[] = [];
  let seq = 0;

  for (const block of blocks) {
    const lines = block
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 0);

    if (lines.length === 0) continue;
    if (
      lines[0].startsWith("WEBVTT") ||
      lines[0].startsWith("NOTE") ||
      lines[0].startsWith("STYLE")
    ) {
      continue;
    }

    const timeLineIndex = lines.findIndex((line) => line.includes("-->"));
    if (timeLineIndex === -1) continue;

    const timeLine = lines[timeLineIndex];
    const [startRaw, endAndSettings] = timeLine.split("-->");
    if (!startRaw || !endAndSettings) continue;

    const endRaw = endAndSettings.trim().split(/\s+/)[0];
    const startTime = parseTimestamp(startRaw);
    const endTime = parseTimestamp(endRaw);
    if (startTime === null || endTime === null || endTime < startTime) continue;

    const textLines = lines.slice(timeLineIndex + 1);
    const text = cleanSubtitleText(textLines.join("\n"));
    if (!text) continue;

    cues.push({
      id: `cue-${seq++}`,
      startTime,
      endTime,
      text,
    });
  }

  return cues.sort((a, b) => a.startTime - b.startTime);
}

/**
 * Finds the active subtitle cue for a given playback time (in seconds).
 */
export function findCueAtTime(
  cues: TimedSubtitleCue[],
  currentTime: number,
): TimedSubtitleCue | null {
  if (cues.length === 0) return null;

  let lo = 0;
  let hi = cues.length - 1;
  let candidate = -1;

  while (lo <= hi) {
    const mid = (lo + hi) >>> 1;
    if (cues[mid].startTime <= currentTime) {
      candidate = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  if (candidate === -1) return null;
  const cue = cues[candidate];
  if (currentTime >= cue.startTime && currentTime <= cue.endTime) {
    return cue;
  }
  return null;
}
