import type { SavedWord } from "./types";

function escapeCsvCell(value: string): string {
  const safe = value.replace(/\r?\n/g, " ").trim();
  if (/[",]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Exports saved words as UTF-8 BOM CSV compatible with Excel and Anki CSV import.
 * Columns: Front (Expression), Back (Turkish Meaning + POS), Context Sentence, Level, Source
 */
export function exportSavedWordsToCsv(words: SavedWord[]): string {
  const header = [
    "Ifade",
    "Turkce Anlam",
    "Tur",
    "Ornek Cumle",
    "Seviye",
    "Kaynak",
  ].join(",");

  const rows = words.map((w) =>
    [
      escapeCsvCell(w.expression),
      escapeCsvCell(w.meaningTr),
      escapeCsvCell(w.partOfSpeech),
      escapeCsvCell(w.sentence),
      escapeCsvCell(w.level ?? ""),
      escapeCsvCell(w.sourceTitle ?? w.sourceUrl ?? ""),
    ].join(","),
  );

  // Prefix UTF-8 BOM so Turkish characters display properly in Excel/Anki
  return `\uFEFF${[header, ...rows].join("\r\n")}`;
}
