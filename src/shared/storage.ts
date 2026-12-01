import { DEFAULT_SETTINGS, type SavedWord, type UserSettings } from "./types";

const SETTINGS_KEY = "wordlens_settings_v1";
const VOCAB_KEY = "wordlens_saved_words_v1";

function hasChromeStorage(): boolean {
  return (
    typeof chrome !== "undefined" &&
    Boolean(chrome.storage) &&
    Boolean(chrome.storage.local)
  );
}

const memoryStore = new Map<string, unknown>();

async function getRaw<T>(key: string): Promise<T | undefined> {
  if (hasChromeStorage()) {
    const result = await chrome.storage.local.get(key);
    return result[key] as T | undefined;
  }
  return memoryStore.get(key) as T | undefined;
}

async function setRaw<T>(key: string, value: T): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set({ [key]: value });
    return;
  }
  memoryStore.set(key, value);
}

const DEPRECATED_MODELS = new Set([
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-3.8-flash-lite",
]);

export async function getSettings(): Promise<UserSettings> {
  const stored = await getRaw<Partial<UserSettings>>(SETTINGS_KEY);
  const merged: UserSettings = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  if (DEPRECATED_MODELS.has(merged.geminiModel)) {
    merged.geminiModel = DEFAULT_SETTINGS.geminiModel;
  }
  if (merged.hoverDelayMs === 120) {
    merged.hoverDelayMs = DEFAULT_SETTINGS.hoverDelayMs;
  }
  if (merged.pinDurationMs === 4500) {
    merged.pinDurationMs = DEFAULT_SETTINGS.pinDurationMs;
  }
  return merged;
}

export async function updateSettings(
  patch: Partial<UserSettings>,
): Promise<UserSettings> {
  const current = await getSettings();
  const next: UserSettings = { ...current, ...patch };
  await setRaw(SETTINGS_KEY, next);
  return next;
}

export async function getSavedWords(): Promise<SavedWord[]> {
  const words = await getRaw<SavedWord[]>(VOCAB_KEY);
  return Array.isArray(words) ? words : [];
}

export async function saveWord(
  input: Omit<SavedWord, "id" | "savedAt">,
): Promise<SavedWord> {
  const existing = await getSavedWords();
  const normalizedExpr = input.expression.trim().toLowerCase();
  const normalizedSentence = input.sentence.trim().toLowerCase();

  const duplicate = existing.find(
    (item) =>
      item.expression.trim().toLowerCase() === normalizedExpr &&
      item.sentence.trim().toLowerCase() === normalizedSentence,
  );
  if (duplicate) {
    return duplicate;
  }

  const entry: SavedWord = {
    ...input,
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    savedAt: Date.now(),
  };

  const updated = [entry, ...existing].slice(0, 5000);
  await setRaw(VOCAB_KEY, updated);
  return entry;
}

export async function deleteSavedWord(id: string): Promise<SavedWord[]> {
  const existing = await getSavedWords();
  const updated = existing.filter((w) => w.id !== id);
  await setRaw(VOCAB_KEY, updated);
  return updated;
}

export function onSettingsChanged(
  callback: (next: UserSettings) => void,
): () => void {
  if (!hasChromeStorage() || !chrome.storage.onChanged) {
    return () => {};
  }
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    areaName: string,
  ) => {
    if (areaName === "local" && changes[SETTINGS_KEY]) {
      const next = {
        ...DEFAULT_SETTINGS,
        ...((changes[SETTINGS_KEY].newValue as Partial<UserSettings>) ?? {}),
      };
      callback(next);
    }
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
