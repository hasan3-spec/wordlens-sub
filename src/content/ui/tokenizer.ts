import type { SubtitleToken } from "../../shared/types";

// Matches English/Latin words including internal apostrophes (don't, it's) and hyphens (well-known)
const TOKEN_REGEX = /([A-Za-z]+(?:['’\-][A-Za-z]+)*)|([^A-Za-z]+)/g;

export function tokenizeSubtitle(text: string): SubtitleToken[] {
  const tokens: SubtitleToken[] = [];
  let wordIndex = 0;

  for (const match of text.matchAll(TOKEN_REGEX)) {
    const wordPart = match[1];
    const nonWordPart = match[2];

    if (wordPart !== undefined) {
      tokens.push({
        text: wordPart,
        isWord: true,
        wordIndex,
        normalized: wordPart.replace(/’/g, "'").toLowerCase(),
      });
      wordIndex += 1;
    } else if (nonWordPart !== undefined) {
      tokens.push({
        text: nonWordPart,
        isWord: false,
        wordIndex: -1,
        normalized: nonWordPart,
      });
    }
  }

  return tokens;
}

export function cleanSubtitleText(raw: string): string {
  return raw
    .replace(/<[^>]+>/g, "") // Strip VTT/SRT HTML tags like <i>, <c.color>
    .replace(/\{\\[^}]+\}/g, "") // Strip ASS/SSA style tags
    .replace(/\u200B/g, "") // Zero-width spaces
    .replace(/[ \t]+/g, " ")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}
