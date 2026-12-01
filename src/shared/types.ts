export type CefrLevel = "A1" | "A2" | "B1" | "B2" | "C1" | "C2";

export interface SubtitleToken {
  text: string;
  isWord: boolean;
  wordIndex: number; // -1 for whitespace / punctuation
  normalized: string;
}

export interface WordLookupRequest {
  word: string;
  wordIndex: number;
  sentence: string;
  prevSentence?: string;
}

export interface WordLookupResponse {
  matchedExpression: string;
  matchedWordIndices: number[];
  partOfSpeech: string;
  contextualMeaningTr: string;
  literalMeaningTr?: string;
  level?: CefrLevel;
  fromCache?: boolean;
}

export interface SavedWord {
  id: string;
  expression: string;
  meaningTr: string;
  partOfSpeech: string;
  sentence: string;
  level?: CefrLevel;
  sourceTitle?: string;
  sourceUrl?: string;
  savedAt: number;
}

export interface UserSettings {
  enabled: boolean;
  autoPause: boolean;
  pinDurationMs: number;
  fontSizePx: number;
  hoverDelayMs: number;
  geminiApiKey: string;
  geminiModel: string;
  useMockProvider: boolean;
}

export const DEFAULT_SETTINGS: UserSettings = {
  enabled: true,
  autoPause: false,
  pinDurationMs: 4500,
  fontSizePx: 26,
  hoverDelayMs: 120,
  geminiApiKey: "",
  geminiModel: "gemini-flash-lite-latest",
  useMockProvider: false,
};

export type RuntimeMessage =
  | { type: "LOOKUP_WORD"; payload: WordLookupRequest }
  | { type: "SAVE_WORD"; payload: Omit<SavedWord, "id" | "savedAt"> }
  | { type: "GET_SAVED_WORDS" }
  | { type: "DELETE_SAVED_WORD"; payload: { id: string } }
  | { type: "GET_SETTINGS" }
  | { type: "UPDATE_SETTINGS"; payload: Partial<UserSettings> }
  | { type: "TEST_CONNECTION"; payload?: { apiKey?: string; model?: string } }
  | { type: "CLEAR_CACHE" };

export type RuntimeResponse<T = unknown> =
  | { ok: true; data: T }
  | { ok: false; error: string };
