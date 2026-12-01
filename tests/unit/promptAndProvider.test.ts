import { describe, expect, it, vi } from "vitest";
import {
  buildContextualPrompt,
  parseAIResponseJson,
} from "../../src/background/ai/prompt";
import {
  GeminiProvider,
  MockAIProvider,
} from "../../src/background/ai/providers";

describe("prompt & JSON parser", () => {
  it("builds indexed prompt including previous sentence when given", () => {
    const prompt = buildContextualPrompt({
      word: "put",
      wordIndex: 2,
      sentence: "I can't put up with this.",
      prevSentence: "He yelled again.",
    });
    expect(prompt).toContain("Önceki replik: He yelled again.");
    expect(prompt).toContain("[2]put [3]up [4]with");
    expect(prompt).toContain('Seçili kelime: "put" (indeks: 2)');
  });

  it("parses fenced JSON and clamps invalid indices safely", () => {
    const raw = `\`\`\`json
    {
      "matchedExpression": "put up with",
      "matchedWordIndices": [2, 3, 4, 99, -1],
      "partOfSpeech": "phrasal verb",
      "contextualMeaningTr": "tahammül etmek",
      "level": "b2"
    }
    \`\`\``;
    const parsed = parseAIResponseJson(raw, "put", 2, 5);
    expect(parsed.matchedExpression).toBe("put up with");
    expect(parsed.matchedWordIndices).toEqual([2, 3, 4]);
    expect(parsed.contextualMeaningTr).toBe("tahammül etmek");
    expect(parsed.level).toBe("B2");
  });
});

describe("MockAIProvider", () => {
  it("detects multi-word phrasal verbs regardless of which word is hovered", async () => {
    const provider = new MockAIProvider(0);
    const res = await provider.lookupWord({
      word: "up",
      wordIndex: 3,
      sentence: "I can't put up with this nonsense.",
    });
    expect(res.matchedExpression).toBe("put up with");
    expect(res.matchedWordIndices).toEqual([2, 3, 4]);
    expect(res.partOfSpeech).toBe("phrasal verb");
  });

  it("returns contextual meaning for single words", async () => {
    const provider = new MockAIProvider(0);
    const res = await provider.lookupWord({
      word: "reluctant",
      wordIndex: 2,
      sentence: "She was reluctant to leave.",
    });
    expect(res.matchedExpression).toBe("reluctant");
    expect(res.contextualMeaningTr).toContain("isteksiz");
  });
});

describe("GeminiProvider", () => {
  it("sends structured request and parses valid response", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    matchedExpression: "figure out",
                    matchedWordIndices: [2, 3],
                    partOfSpeech: "phrasal verb",
                    contextualMeaningTr: "çözmek, anlamak",
                    level: "B1",
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    const provider = new GeminiProvider({
      apiKey: "test-key",
      model: "gemini-3.8-flash",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const res = await provider.lookupWord({
      word: "figure",
      wordIndex: 2,
      sentence: "We will figure out the mystery.",
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(res.matchedExpression).toBe("figure out");
    expect(res.matchedWordIndices).toEqual([2, 3]);
    expect(res.contextualMeaningTr).toBe("çözmek, anlamak");
  });

  it("surfaces clear Turkish error for invalid API key (403)", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => "API key invalid",
    });

    const provider = new GeminiProvider({
      apiKey: "bad-key",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    await expect(
      provider.lookupWord({
        word: "truth",
        wordIndex: 0,
        sentence: "Truth hurts.",
      }),
    ).rejects.toThrow(/403.*API key invalid/i);
  });

  it("never binds global fetch to the GeminiProvider instance (Firefox WebIDL safety)", async () => {
    let observedThis: unknown = "unset";
    const originalFetch = globalThis.fetch;
    globalThis.fetch = function (this: unknown) {
      observedThis = this;
      return Promise.resolve({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      matchedExpression: "truth",
                      matchedWordIndices: [0],
                      partOfSpeech: "isim",
                      contextualMeaningTr: "gerçek",
                      level: "B1",
                    }),
                  },
                ],
              },
            },
          ],
        }),
      } as Response);
    } as typeof fetch;

    try {
      const provider = new GeminiProvider({ apiKey: "test-key" });
      await provider.lookupWord({
        word: "truth",
        wordIndex: 0,
        sentence: "Truth hurts.",
      });
      expect(observedThis).toBe(globalThis);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("automatically routes AQ. keys to Vertex AI Express Mode endpoint", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    matchedExpression: "reluctant",
                    matchedWordIndices: [2],
                    partOfSpeech: "sıfat",
                    contextualMeaningTr: "isteksiz",
                    level: "B2",
                  }),
                },
              ],
            },
          },
        ],
      }),
    });

    const provider = new GeminiProvider({
      apiKey: "AQ.Ab8RN6ExampleKey",
      model: "gemini-3.8-flash",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const res = await provider.lookupWord({
      word: "reluctant",
      wordIndex: 2,
      sentence: "She was reluctant to leave.",
    });

    const calledUrl = String(mockFetch.mock.calls[0][0]);
    expect(calledUrl).toContain(
      "https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-3.8-flash:generateContent",
    );
    expect(res.contextualMeaningTr).toBe("isteksiz");
  });

  it("falls back to gemini-3.8-flash-lite automatically on 503 UNAVAILABLE", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: async () =>
          JSON.stringify({
            error: { status: "UNAVAILABLE", message: "High demand" },
          }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      matchedExpression: "reluctant",
                      matchedWordIndices: [2],
                      partOfSpeech: "sıfat",
                      contextualMeaningTr: "isteksiz, gönülsüz",
                      level: "B2",
                    }),
                  },
                ],
              },
            },
          ],
        }),
      });

    const provider = new GeminiProvider({
      apiKey: "AIzaTestKey",
      model: "gemini-3.8-flash",
      fetchImpl: mockFetch as unknown as typeof fetch,
    });

    const res = await provider.lookupWord({
      word: "reluctant",
      wordIndex: 2,
      sentence: "She was reluctant to leave.",
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(String(mockFetch.mock.calls[1][0])).toContain(
      "gemini-3.8-flash-lite",
    );
    expect(res.contextualMeaningTr).toBe("isteksiz, gönülsüz");
  });
});
