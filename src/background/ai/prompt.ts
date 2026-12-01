import type {
  CefrLevel,
  WordLookupRequest,
  WordLookupResponse,
} from "../../shared/types";
import { tokenizeSubtitle } from "../../content/ui/tokenizer";

const VALID_LEVELS = new Set<CefrLevel>(["A1", "A2", "B1", "B2", "C1", "C2"]);

export const SYSTEM_INSTRUCTION = `Sen İngilizce öğrenen Türkçe konuşan kullanıcılar için çalışan ultra-hızlı bağlamsal altyazı sözlüğüsün.
Verilen İngilizce cümlede kullanıcının seçtiği kelimenin (indeks numarasıyla verilir) BU CÜMLEDEKİ gerçek Türkçe anlamını döndür.

Kurallar:
1. Eğer seçili kelime bir phrasal verb, deyim veya kalıp ifadenin parçasıysa (ör. "put up with", "give up", "figure out", "break a leg", "run out of"), tüm ifadeyi "matchedExpression" olarak yaz ve cümledeki tüm kelime indekslerini "matchedWordIndices" dizisinde ver.
2. "contextualMeaningTr" alanı kısa, doğal, günlük Türkçe karşılık olsun (1-5 kelime).
3. Sadece deyim/mecaz varsa "literalMeaningTr" alanına kısa bir açıklama ekle; düz anlamlı kelimelerde boş bırak.
4. SADECE geçerli JSON döndür, başka hiçbir metin veya markdown ekleme.

JSON şeması:
{
  "matchedExpression": "string",
  "matchedWordIndices": [0],
  "partOfSpeech": "fiil | isim | sıfat | zarf | deyim | phrasal verb | bağlaç | ünlem",
  "contextualMeaningTr": "string",
  "literalMeaningTr": "string (opsiyonel)",
  "level": "A1 | A2 | B1 | B2 | C1 | C2"
}`;

export function buildContextualPrompt(req: WordLookupRequest): string {
  const tokens = tokenizeSubtitle(req.sentence).filter((t) => t.isWord);
  const indexedLine = tokens.map((t) => `[${t.wordIndex}]${t.text}`).join(" ");

  const parts = [
    `Cümle: ${req.sentence}`,
    `İndeksli kelimeler: ${indexedLine}`,
    `Seçili kelime: "${req.word}" (indeks: ${req.wordIndex})`,
  ];

  if (req.prevSentence && req.prevSentence.trim().length > 0) {
    parts.unshift(`Önceki replik: ${req.prevSentence}`);
  }

  return parts.join("\n");
}

function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fenceMatch) {
    return fenceMatch[1].trim();
  }
  const firstBrace = trimmed.indexOf("{");
  const lastBrace = trimmed.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export function parseAIResponseJson(
  rawText: string,
  fallbackWord: string,
  fallbackWordIndex: number,
  maxWordIndex?: number,
): WordLookupResponse {
  const cleaned = stripCodeFences(rawText);
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  const matchedExpression =
    typeof parsed.matchedExpression === "string" &&
    parsed.matchedExpression.trim().length > 0
      ? parsed.matchedExpression.trim()
      : fallbackWord;

  let matchedWordIndices: number[] = [fallbackWordIndex];
  if (Array.isArray(parsed.matchedWordIndices)) {
    const valid = parsed.matchedWordIndices
      .map((n) => Number(n))
      .filter(
        (n) =>
          Number.isInteger(n) &&
          n >= 0 &&
          (maxWordIndex === undefined || n <= maxWordIndex),
      );
    if (valid.length > 0) {
      matchedWordIndices = Array.from(new Set(valid)).sort((a, b) => a - b);
    }
  }

  const contextualMeaningTr =
    typeof parsed.contextualMeaningTr === "string" &&
    parsed.contextualMeaningTr.trim().length > 0
      ? parsed.contextualMeaningTr.trim()
      : "Anlam bulunamadı";

  const partOfSpeech =
    typeof parsed.partOfSpeech === "string" &&
    parsed.partOfSpeech.trim().length > 0
      ? parsed.partOfSpeech.trim()
      : "kelime";

  const literalMeaningTr =
    typeof parsed.literalMeaningTr === "string" &&
    parsed.literalMeaningTr.trim().length > 0
      ? parsed.literalMeaningTr.trim()
      : undefined;

  const rawLevel =
    typeof parsed.level === "string" ? parsed.level.trim().toUpperCase() : "";
  const level = VALID_LEVELS.has(rawLevel as CefrLevel)
    ? (rawLevel as CefrLevel)
    : undefined;

  return {
    matchedExpression,
    matchedWordIndices,
    partOfSpeech,
    contextualMeaningTr,
    literalMeaningTr,
    level,
  };
}
