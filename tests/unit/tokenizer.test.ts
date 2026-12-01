import { describe, expect, it } from "vitest";
import {
  cleanSubtitleText,
  tokenizeSubtitle,
} from "../../src/content/ui/tokenizer";

describe("tokenizeSubtitle", () => {
  it("splits words while preserving apostrophes, hyphens, and punctuation", () => {
    const tokens = tokenizeSubtitle("I can't put up with this well-known trick!");
    const words = tokens.filter((t) => t.isWord);

    expect(words.map((w) => w.text)).toEqual([
      "I",
      "can't",
      "put",
      "up",
      "with",
      "this",
      "well-known",
      "trick",
    ]);
    expect(words.map((w) => w.wordIndex)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(tokens.map((t) => t.text).join("")).toBe(
      "I can't put up with this well-known trick!",
    );
  });

  it("normalizes smart apostrophes cleanly", () => {
    const words = tokenizeSubtitle("It’s inevitable.").filter((t) => t.isWord);
    expect(words[0].normalized).toBe("it's");
    expect(words[1].normalized).toBe("inevitable");
  });
});

describe("cleanSubtitleText", () => {
  it("strips HTML and ASS tags and collapses whitespace", () => {
    const raw = "<i>{\\an8}She  was   reluctant</i>\r\n  <c.yellow>to leave.</c>";
    expect(cleanSubtitleText(raw)).toBe("She was reluctant\nto leave.");
  });
});
