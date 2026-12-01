import type {
  CefrLevel,
  WordLookupRequest,
  WordLookupResponse,
} from "../../shared/types";
import { tokenizeSubtitle } from "../../content/ui/tokenizer";
import {
  buildContextualPrompt,
  parseAIResponseJson,
  SYSTEM_INSTRUCTION,
} from "./prompt";

export interface AIProvider {
  readonly name: string;
  lookupWord(req: WordLookupRequest): Promise<WordLookupResponse>;
  testConnection(): Promise<{ ok: boolean; message: string }>;
}

export interface GeminiProviderOptions {
  apiKey: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function extractGoogleErrorDetail(errBody: string): string {
  try {
    const parsed = JSON.parse(errBody) as {
      error?: { message?: string; status?: string };
    };
    const msg = parsed.error?.message?.trim();
    const status = parsed.error?.status?.trim();
    if (msg && status) return `${status}: ${msg}`;
    if (msg) return msg;
  } catch {
    // fallback to raw text
  }
  return errBody.replace(/\s+/g, " ").trim().slice(0, 180);
}

type ThinkingMode = "minimal" | "budget0" | "compat";
const modelThinkingModeCache = new Map<string, ThinkingMode>();

export class GeminiProvider implements AIProvider {
  readonly name = "gemini";
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;
  private lastSucceededModel: string;

  constructor(options: GeminiProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.model = options.model?.trim() || "gemini-flash-lite-latest";
    this.lastSucceededModel = this.model;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.fetchImpl =
      options.fetchImpl ??
      ((input, init) => globalThis.fetch(input, init));
  }

  private buildUrl(modelId: string, useVertexExpress = false): string {
    const modelEnc = encodeURIComponent(modelId);
    const keyEnc = encodeURIComponent(this.apiKey);
    return useVertexExpress
      ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${modelEnc}:generateContent?key=${keyEnc}`
      : `https://generativelanguage.googleapis.com/v1beta/models/${modelEnc}:generateContent?key=${keyEnc}`;
  }

  private async discoverAvailableFlashModels(): Promise<string[]> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(this.apiKey)}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const fetchFn = this.fetchImpl;
      const res = await fetchFn(url, { method: "GET", signal: controller.signal });
      if (!res.ok) return [];
      const data = (await res.json()) as {
        models?: Array<{
          name?: string;
          supportedGenerationMethods?: string[];
        }>;
      };
      const names = (data.models ?? [])
        .filter((m) =>
          m.supportedGenerationMethods?.includes("generateContent"),
        )
        .map((m) => (m.name ?? "").replace(/^models\//, ""))
        .filter(
          (id) =>
            id.startsWith("gemini-") &&
            !/(tts|image|embedding|audio|robotics|computer-use|vision|exp)/i.test(
              id,
            ),
        );

      // Prefer flash-lite, then flash, then other gemini text models
      const score = (id: string) => {
        if (id.includes("flash-lite")) return 0;
        if (id.includes("flash")) return 1;
        return 2;
      };
      return names.sort((a, b) => score(a) - score(b));
    } catch {
      return [];
    } finally {
      clearTimeout(timer);
    }
  }

  private async callEndpoint(
    url: string,
    payload: string,
    req: WordLookupRequest,
  ): Promise<{ ok: true; data: WordLookupResponse } | { ok: false; status: number; error: Error }> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const fetchFn = this.fetchImpl;
      const response = await fetchFn(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: payload,
      });

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        const detail = extractGoogleErrorDetail(errBody);
        const err = new Error(
          response.status === 429
            ? `Gemini API hız/kota sınırına ulaşıldı (429): ${detail || "Birkaç saniye sonra tekrar deneyin."}`
            : response.status === 400 || response.status === 401 || response.status === 403
              ? `API anahtarı veya istek reddedildi (${response.status}): ${detail || "Lütfen anahtarınızı kontrol edin."}`
              : `Gemini API hatası (${response.status}): ${detail}`,
        );
        return { ok: false, status: response.status, error: err };
      }

      const data = (await response.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) {
        return {
          ok: false,
          status: 502,
          error: new Error("Gemini API boş yanıt döndürdü."),
        };
      }

      const wordTokens = tokenizeSubtitle(req.sentence).filter((t) => t.isWord);
      const maxIndex = Math.max(0, wordTokens.length - 1);

      return {
        ok: true,
        data: parseAIResponseJson(rawText, req.word, req.wordIndex, maxIndex),
      };
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return {
          ok: false,
          status: 408,
          error: new Error(
            "AI yanıtı zaman aşımına uğradı. İnternet bağlantınızı kontrol edin.",
          ),
        };
      }
      return {
        ok: false,
        status: 0,
        error: err instanceof Error ? err : new Error(String(err)),
      };
    } finally {
      clearTimeout(timer);
    }
  }

  async lookupWord(req: WordLookupRequest): Promise<WordLookupResponse> {
    if (!this.apiKey) {
      throw new Error(
        "Gemini API anahtarı girilmemiş. Eklenti ayarlarından API anahtarınızı ekleyin veya Demo Modunu açın.",
      );
    }

    const baseBody = {
      systemInstruction: {
        parts: [{ text: SYSTEM_INSTRUCTION }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: buildContextualPrompt(req) }],
        },
      ],
    };

    const minimalPayload = JSON.stringify({
      ...baseBody,
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 180,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingLevel: "MINIMAL" },
      },
    });

    const budgetZeroPayload = JSON.stringify({
      ...baseBody,
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 180,
        responseMimeType: "application/json",
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const compatPayload = JSON.stringify({
      ...baseBody,
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 256,
        responseMimeType: "application/json",
      },
    });

    const payloadForMode = (mode: ThinkingMode): string => {
      if (mode === "minimal") return minimalPayload;
      if (mode === "budget0") return budgetZeroPayload;
      return compatPayload;
    };

    const callFastOrCompat = async (modelId: string, url: string) => {
      const cachedMode = modelThinkingModeCache.get(modelId);
      if (cachedMode) {
        return this.callEndpoint(url, payloadForMode(cachedMode), req);
      }

      // 1. Try Gemini 3+ native thinkingLevel: "MINIMAL"
      const resMinimal = await this.callEndpoint(url, minimalPayload, req);
      if (resMinimal.ok) {
        modelThinkingModeCache.set(modelId, "minimal");
        return resMinimal;
      }
      if (resMinimal.status !== 400) return resMinimal;

      // 2. Try Gemini 2.5 thinkingBudget: 0
      const resBudget = await this.callEndpoint(url, budgetZeroPayload, req);
      if (resBudget.ok) {
        modelThinkingModeCache.set(modelId, "budget0");
        return resBudget;
      }
      if (resBudget.status !== 400) return resBudget;

      // 3. Fallback without thinkingConfig
      const resCompat = await this.callEndpoint(url, compatPayload, req);
      if (resCompat.ok) {
        modelThinkingModeCache.set(modelId, "compat");
      }
      return resCompat;
    };

    const initialModels = Array.from(
      new Set([
        this.model,
        "gemini-flash-lite-latest",
        "gemini-flash-latest",
      ]),
    );

    let lastError: Error | null = null;
    const triedModels = new Set<string>();

    for (const modelId of initialModels) {
      triedModels.add(modelId);
      const res = await callFastOrCompat(modelId, this.buildUrl(modelId, false));
      if (res.ok) {
        this.lastSucceededModel = modelId;
        return res.data;
      }
      lastError = res.error;

      // For AQ. keys, only try Vertex AI Express endpoint on auth rejection (401/403)
      if (this.apiKey.startsWith("AQ.") && [401, 403].includes(res.status)) {
        const vRes = await callFastOrCompat(modelId, this.buildUrl(modelId, true));
        if (vRes.ok) {
          this.lastSucceededModel = modelId;
          return vRes.data;
        }
        lastError = vRes.error;
      }

      if (![404, 429, 500, 503].includes(res.status)) {
        throw lastError;
      }
    }

    // Dynamic fallback: query ListModels to discover live generateContent models on this account
    const discovered = await this.discoverAvailableFlashModels();
    for (const modelId of discovered.slice(0, 3)) {
      if (triedModels.has(modelId)) continue;
      triedModels.add(modelId);
      const res = await callFastOrCompat(modelId, this.buildUrl(modelId, false));
      if (res.ok) {
        this.lastSucceededModel = modelId;
        return res.data;
      }
      lastError = res.error;
    }

    throw lastError ?? new Error("Gemini API isteği başarısız oldu.");
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    if (!this.apiKey) {
      return { ok: false, message: "API anahtarı boş." };
    }
    try {
      const res = await this.lookupWord({
        word: "reluctant",
        wordIndex: 2,
        sentence: "She was reluctant to leave.",
      });
      return {
        ok: true,
        message: `Bağlantı başarılı (${this.lastSucceededModel}) — örnek: "${res.matchedExpression}" → "${res.contextualMeaningTr}"`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Bağlantı başarısız.",
      };
    }
  }
}

export interface GroqProviderOptions {
  apiKey: string;
  model?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/**
 * Ultra-fast non-thinking free-tier provider using Groq (Llama 3.1 8B Instant ~150-200ms).
 */
export class GroqProvider implements AIProvider {
  readonly name = "groq";
  private readonly apiKey: string;
  private readonly model: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: GroqProviderOptions) {
    this.apiKey = options.apiKey.trim();
    this.model = options.model?.trim() || "llama-3.1-8b-instant";
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.fetchImpl =
      options.fetchImpl ??
      ((input, init) => globalThis.fetch(input, init));
  }

  async lookupWord(req: WordLookupRequest): Promise<WordLookupResponse> {
    if (!this.apiKey) {
      throw new Error(
        "Groq API anahtarı girilmemiş. console.groq.com adresinden ücretsiz anahtar alıp ayarlara ekleyin.",
      );
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const fetchFn = this.fetchImpl;
      const response = await fetchFn(
        "https://api.groq.com/openai/v1/chat/completions",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.apiKey}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: this.model,
            temperature: 0.1,
            max_tokens: 180,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: SYSTEM_INSTRUCTION },
              { role: "user", content: buildContextualPrompt(req) },
            ],
          }),
        },
      );

      if (!response.ok) {
        const errBody = await response.text().catch(() => "");
        const detail = extractGoogleErrorDetail(errBody);
        if (response.status === 401 || response.status === 403) {
          throw new Error(
            `Groq API anahtarı geçersiz (${response.status}): ${detail || "Anahtarınızı kontrol edin."}`,
          );
        }
        if (response.status === 429) {
          throw new Error(
            `Groq hız sınırına ulaşıldı (429): ${detail || "Birkaç saniye sonra tekrar deneyin."}`,
          );
        }
        throw new Error(`Groq API hatası (${response.status}): ${detail}`);
      }

      const data = (await response.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };

      const rawText = data.choices?.[0]?.message?.content;
      if (!rawText) {
        throw new Error("Groq API boş yanıt döndürdü.");
      }

      const wordTokens = tokenizeSubtitle(req.sentence).filter((t) => t.isWord);
      const maxIndex = Math.max(0, wordTokens.length - 1);

      return parseAIResponseJson(rawText, req.word, req.wordIndex, maxIndex);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        throw new Error(
          "Groq yanıtı zaman aşımına uğradı. İnternet bağlantınızı kontrol edin.",
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    if (!this.apiKey) {
      return { ok: false, message: "Groq API anahtarı boş." };
    }
    try {
      const res = await this.lookupWord({
        word: "reluctant",
        wordIndex: 2,
        sentence: "She was reluctant to leave.",
      });
      return {
        ok: true,
        message: `Bağlantı başarılı (${this.model}) — örnek: "${res.matchedExpression}" → "${res.contextualMeaningTr}"`,
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? err.message : "Groq bağlantısı başarısız.",
      };
    }
  }
}

interface MockPhraseEntry {
  words: string[];
  expression: string;
  partOfSpeech: string;
  meaningTr: string;
  literalMeaningTr?: string;
  level: CefrLevel;
}

const MOCK_PHRASES: MockPhraseEntry[] = [
  {
    words: ["put", "up", "with"],
    expression: "put up with",
    partOfSpeech: "phrasal verb",
    meaningTr: "tahammül etmek, katlanmak",
    literalMeaningTr: "Kalıp ifade: rahatsız edici bir duruma sabretmek",
    level: "B2",
  },
  {
    words: ["give", "up"],
    expression: "give up",
    partOfSpeech: "phrasal verb",
    meaningTr: "pes etmek, vazgeçmek",
    literalMeaningTr: "Kalıp ifade: çabalamayı bırakmak",
    level: "B1",
  },
  {
    words: ["figure", "out"],
    expression: "figure out",
    partOfSpeech: "phrasal verb",
    meaningTr: "çözmek, anlamak",
    literalMeaningTr: "Kalıp ifade: bir sorunu düşünerek çözmek",
    level: "B1",
  },
  {
    words: ["break", "a", "leg"],
    expression: "break a leg",
    partOfSpeech: "deyim",
    meaningTr: "bol şans!",
    literalMeaningTr: "Düz anlamı 'bacağını kır' olsa da sahne öncesi iyi şans dileğidir",
    level: "B2",
  },
  {
    words: ["run", "out", "of"],
    expression: "run out of",
    partOfSpeech: "phrasal verb",
    meaningTr: "tükenmek, bitmek",
    literalMeaningTr: "Kalıp ifade: elindeki stoğu bitirmek",
    level: "B1",
  },
  {
    words: ["look", "forward", "to"],
    expression: "look forward to",
    partOfSpeech: "phrasal verb",
    meaningTr: "dört gözle beklemek",
    literalMeaningTr: "Kalıp ifade: heyecanla beklemek",
    level: "B1",
  },
];

const MOCK_WORDS: Record<
  string,
  { partOfSpeech: string; meaningTr: string; level: CefrLevel }
> = {
  reluctant: { partOfSpeech: "sıfat", meaningTr: "isteksiz, gönülsüz", level: "B2" },
  inevitable: { partOfSpeech: "sıfat", meaningTr: "kaçınılmaz", level: "C1" },
  reckless: { partOfSpeech: "sıfat", meaningTr: "pervasız, dikkatsiz", level: "C1" },
  betray: { partOfSpeech: "fiil", meaningTr: "ihanet etmek", level: "B2" },
  compromise: { partOfSpeech: "isim", meaningTr: "uzlaşma, ödün verme", level: "B2" },
  eventually: { partOfSpeech: "zarf", meaningTr: "sonunda, nihayetinde", level: "B1" },
  suspicious: { partOfSpeech: "sıfat", meaningTr: "şüpheli, kuşkulu", level: "B2" },
  subtle: { partOfSpeech: "sıfat", meaningTr: "ince, zor fark edilen", level: "C1" },
  nonsense: { partOfSpeech: "isim", meaningTr: "saçmalık, anlamsız söz", level: "B2" },
  anymore: { partOfSpeech: "zarf", meaningTr: "artık, bundan böyle", level: "A2" },
  tonight: { partOfSpeech: "zarf", meaningTr: "bu gece", level: "A1" },
  leave: { partOfSpeech: "fiil", meaningTr: "ayrılmak, gitmek", level: "A2" },
  truth: { partOfSpeech: "isim", meaningTr: "gerçek, hakikat", level: "B1" },
  evidence: { partOfSpeech: "isim", meaningTr: "kanıt, delil", level: "B2" },
  witness: { partOfSpeech: "isim", meaningTr: "tanık, şahit", level: "B2" },
  pretend: { partOfSpeech: "fiil", meaningTr: "numara yapmak, -mış gibi yapmak", level: "B1" },
  deserve: { partOfSpeech: "fiil", meaningTr: "hak etmek", level: "B1" },
  mystery: { partOfSpeech: "isim", meaningTr: "gizem, sır", level: "B1" },
};

export class MockAIProvider implements AIProvider {
  readonly name = "mock";
  private readonly artificialDelayMs: number;

  constructor(artificialDelayMs = 25) {
    this.artificialDelayMs = artificialDelayMs;
  }

  async lookupWord(req: WordLookupRequest): Promise<WordLookupResponse> {
    if (this.artificialDelayMs > 0) {
      await new Promise((r) => setTimeout(r, this.artificialDelayMs));
    }

    const wordTokens = tokenizeSubtitle(req.sentence).filter((t) => t.isWord);

    // 1. Check multi-word phrasal verbs / idioms covering req.wordIndex
    for (const phrase of MOCK_PHRASES) {
      const len = phrase.words.length;
      for (let start = 0; start <= wordTokens.length - len; start++) {
        if (req.wordIndex < start || req.wordIndex >= start + len) continue;
        const matchesAll = phrase.words.every(
          (w, offset) => wordTokens[start + offset]?.normalized === w,
        );
        if (matchesAll) {
          return {
            matchedExpression: phrase.expression,
            matchedWordIndices: Array.from({ length: len }, (_, i) => start + i),
            partOfSpeech: phrase.partOfSpeech,
            contextualMeaningTr: phrase.meaningTr,
            literalMeaningTr: phrase.literalMeaningTr,
            level: phrase.level,
          };
        }
      }
    }

    // 2. Single-word dictionary lookup
    const norm = req.word.toLowerCase().replace(/^[^a-z']+|[^a-z']+$/g, "");
    const found = MOCK_WORDS[norm];
    if (found) {
      return {
        matchedExpression: req.word,
        matchedWordIndices: [req.wordIndex],
        partOfSpeech: found.partOfSpeech,
        contextualMeaningTr: found.meaningTr,
        level: found.level,
      };
    }

    return {
      matchedExpression: req.word,
      matchedWordIndices: [req.wordIndex],
      partOfSpeech: "kelime",
      contextualMeaningTr: `"${req.word}" (bağlamsal demo karşılığı)`,
      level: "B1",
    };
  }

  async testConnection(): Promise<{ ok: boolean; message: string }> {
    return {
      ok: true,
      message: "Demo (Mock) AI modu aktif — yerel test sözlüğü çalışıyor.",
    };
  }
}
