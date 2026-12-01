import { describe, expect, it } from "vitest";
import {
  findCueAtTime,
  parseSubtitleFile,
} from "../../src/content/adapters/srtParser";

describe("parseSubtitleFile & findCueAtTime", () => {
  it("parses SRT format with comma timestamps and multi-line cues", () => {
    const srt = `1
00:00:01,500 --> 00:00:04,200
<i>I can't put up with</i>
this nonsense anymore.

2
00:00:05,000 --> 00:00:08,000
She was reluctant to leave.
`;
    const cues = parseSubtitleFile(srt);
    expect(cues).toHaveLength(2);
    expect(cues[0].startTime).toBeCloseTo(1.5);
    expect(cues[0].endTime).toBeCloseTo(4.2);
    expect(cues[0].text).toBe("I can't put up with\nthis nonsense anymore.");

    expect(findCueAtTime(cues, 0.5)).toBeNull();
    expect(findCueAtTime(cues, 2.0)?.text).toContain("put up with");
    expect(findCueAtTime(cues, 4.5)).toBeNull();
    expect(findCueAtTime(cues, 6.0)?.text).toBe("She was reluctant to leave.");
  });

  it("parses WebVTT format with header, cue settings, and mm:ss.mmm timestamps", () => {
    const vtt = `WEBVTT

NOTE Sample subtitle file

00:10.000 --> 00:13.500 align:center
Break a leg tonight!
`;
    const cues = parseSubtitleFile(vtt);
    expect(cues).toHaveLength(1);
    expect(cues[0].startTime).toBeCloseTo(10.0);
    expect(cues[0].endTime).toBeCloseTo(13.5);
    expect(cues[0].text).toBe("Break a leg tonight!");
  });
});
