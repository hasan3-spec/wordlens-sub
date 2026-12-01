import { exportSavedWordsToCsv } from "../shared/csv";
import type {
  AIProviderKind,
  RuntimeMessage,
  RuntimeResponse,
  SavedWord,
  UserSettings,
} from "../shared/types";
import { speakEnglish } from "../content/ui/popover";

async function sendMessage<T>(message: RuntimeMessage): Promise<T> {
  const res = (await chrome.runtime.sendMessage(message)) as RuntimeResponse<T>;
  if (!res || !res.ok) {
    throw new Error(res?.error ?? "İstek başarısız oldu.");
  }
  return res.data;
}

let allSavedWords: SavedWord[] = [];

function qs<T extends HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Element not found: ${selector}`);
  return el;
}

function setStatus(text: string, kind: "ok" | "err" | "" = ""): void {
  const el = qs<HTMLDivElement>("#status-msg");
  el.textContent = text;
  el.className = `status ${kind}`.trim();
}

function renderVocabList(filterQuery = ""): void {
  const container = qs<HTMLDivElement>("#vocab-list");
  const countBadge = qs<HTMLSpanElement>("#vocab-count");
  countBadge.textContent = String(allSavedWords.length);

  const q = filterQuery.trim().toLowerCase();
  const filtered = q
    ? allSavedWords.filter(
        (w) =>
          w.expression.toLowerCase().includes(q) ||
          w.meaningTr.toLowerCase().includes(q) ||
          w.sentence.toLowerCase().includes(q),
      )
    : allSavedWords;

  container.innerHTML = "";
  if (filtered.length === 0) {
    const empty = document.createElement("div");
    empty.className = "vocab-empty";
    empty.textContent =
      allSavedWords.length === 0
        ? "Henüz kaydedilmiş kelime yok. Video izlerken anlam kartındaki kaydet ikonuna tıklayarak kelime ekleyebilirsiniz."
        : "Aramanızla eşleşen kelime bulunamadı.";
    container.appendChild(empty);
    return;
  }

  for (const item of filtered) {
    const card = document.createElement("div");
    card.className = "vocab-item";

    const top = document.createElement("div");
    top.className = "vocab-top";

    const expr = document.createElement("span");
    expr.className = "vocab-expr";
    expr.textContent = item.expression;

    const actions = document.createElement("div");
    actions.className = "vocab-item-actions";

    const speakBtn = document.createElement("button");
    speakBtn.type = "button";
    speakBtn.className = "mini-icon-btn";
    speakBtn.textContent = "Dinle";
    speakBtn.addEventListener("click", () => speakEnglish(item.expression));

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "mini-icon-btn del";
    delBtn.textContent = "Sil";
    delBtn.addEventListener("click", async () => {
      allSavedWords = await sendMessage<SavedWord[]>({
        type: "DELETE_SAVED_WORD",
        payload: { id: item.id },
      });
      renderVocabList(qs<HTMLInputElement>("#vocab-search").value);
    });

    actions.appendChild(speakBtn);
    actions.appendChild(delBtn);
    top.appendChild(expr);
    top.appendChild(actions);

    const meaning = document.createElement("div");
    meaning.className = "vocab-meaning";
    meaning.textContent = `${item.meaningTr} (${item.partOfSpeech})`;

    const sentence = document.createElement("div");
    sentence.className = "vocab-sentence";
    sentence.textContent = `"${item.sentence}"`;

    card.appendChild(top);
    card.appendChild(meaning);
    card.appendChild(sentence);
    container.appendChild(card);
  }
}

async function initPopup(): Promise<void> {
  // Tabs
  const tabs = document.querySelectorAll<HTMLButtonElement>(".tab");
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      const target = tab.dataset.tab;
      document
        .querySelectorAll<HTMLElement>(".panel")
        .forEach((p) => p.classList.remove("active"));
      qs<HTMLElement>(`#panel-${target}`).classList.add("active");
    });
  });

  // Load settings & vocabulary
  const [settings, savedWords] = await Promise.all([
    sendMessage<UserSettings>({ type: "GET_SETTINGS" }),
    sendMessage<SavedWord[]>({ type: "GET_SAVED_WORDS" }),
  ]);

  allSavedWords = savedWords;
  renderVocabList();

  const toggleEnabled = qs<HTMLInputElement>("#toggle-enabled");
  const toggleAutoPause = qs<HTMLInputElement>("#toggle-autopause");
  const rangePin = qs<HTMLInputElement>("#range-pin");
  const labelPin = qs<HTMLElement>("#label-pin");
  const rangeFont = qs<HTMLInputElement>("#range-font");
  const labelFont = qs<HTMLElement>("#label-font");
  const selectProvider = qs<HTMLSelectElement>("#select-provider");
  const groupGemini = qs<HTMLDivElement>("#group-gemini");
  const groupGroq = qs<HTMLDivElement>("#group-groq");
  const inputApiKey = qs<HTMLInputElement>("#input-apikey");
  const selectModel = qs<HTMLSelectElement>("#select-model");
  const inputGroqKey = qs<HTMLInputElement>("#input-groq-apikey");
  const selectGroqModel = qs<HTMLSelectElement>("#select-groq-model");
  const toggleMock = qs<HTMLInputElement>("#toggle-mock");

  const syncProviderVisibility = (provider: AIProviderKind) => {
    groupGemini.style.display = provider === "gemini" ? "flex" : "none";
    groupGroq.style.display = provider === "groq" ? "flex" : "none";
  };

  toggleEnabled.checked = settings.enabled;
  toggleAutoPause.checked = settings.autoPause;
  rangePin.value = String(settings.pinDurationMs / 1000);
  labelPin.textContent = `${(settings.pinDurationMs / 1000).toFixed(1)} sn`;
  rangeFont.value = String(settings.fontSizePx);
  labelFont.textContent = `${settings.fontSizePx} px`;
  selectProvider.value = settings.provider;
  syncProviderVisibility(settings.provider);
  inputApiKey.value = settings.geminiApiKey;
  selectModel.value = settings.geminiModel;
  inputGroqKey.value = settings.groqApiKey;
  selectGroqModel.value = settings.groqModel;
  toggleMock.checked = settings.useMockProvider;

  const savePatch = async (patch: Partial<UserSettings>) => {
    await sendMessage<UserSettings>({
      type: "UPDATE_SETTINGS",
      payload: patch,
    });
  };

  toggleEnabled.addEventListener("change", () =>
    savePatch({ enabled: toggleEnabled.checked }),
  );
  toggleAutoPause.addEventListener("change", () =>
    savePatch({ autoPause: toggleAutoPause.checked }),
  );
  rangePin.addEventListener("input", () => {
    const sec = Number(rangePin.value);
    labelPin.textContent = `${sec.toFixed(1)} sn`;
    savePatch({ pinDurationMs: Math.round(sec * 1000) });
  });
  rangeFont.addEventListener("input", () => {
    const px = Number(rangeFont.value);
    labelFont.textContent = `${px} px`;
    savePatch({ fontSizePx: px });
  });
  selectProvider.addEventListener("change", () => {
    const nextProvider = selectProvider.value as AIProviderKind;
    syncProviderVisibility(nextProvider);
    savePatch({ provider: nextProvider });
  });
  inputApiKey.addEventListener("change", () =>
    savePatch({ geminiApiKey: inputApiKey.value.trim() }),
  );
  selectModel.addEventListener("change", () =>
    savePatch({ geminiModel: selectModel.value }),
  );
  inputGroqKey.addEventListener("change", () =>
    savePatch({ groqApiKey: inputGroqKey.value.trim() }),
  );
  selectGroqModel.addEventListener("change", () =>
    savePatch({ groqModel: selectGroqModel.value }),
  );
  toggleMock.addEventListener("change", () =>
    savePatch({ useMockProvider: toggleMock.checked }),
  );

  // Test connection
  const btnTest = qs<HTMLButtonElement>("#btn-test");
  btnTest.addEventListener("click", async () => {
    btnTest.disabled = true;
    setStatus("Bağlantı test ediliyor...");
    try {
      const provider = selectProvider.value as AIProviderKind;
      const apiKey =
        provider === "groq"
          ? inputGroqKey.value.trim()
          : inputApiKey.value.trim();
      const model =
        provider === "groq" ? selectGroqModel.value : selectModel.value;

      await savePatch({
        provider,
        geminiApiKey: inputApiKey.value.trim(),
        geminiModel: selectModel.value,
        groqApiKey: inputGroqKey.value.trim(),
        groqModel: selectGroqModel.value,
      });

      const res = await sendMessage<{ ok: boolean; message: string }>({
        type: "TEST_CONNECTION",
        payload: { provider, apiKey, model },
      });
      setStatus(res.message, res.ok ? "ok" : "err");
    } catch (err) {
      setStatus(
        err instanceof Error ? err.message : "Test başarısız.",
        "err",
      );
    } finally {
      btnTest.disabled = false;
    }
  });

  // Clear cache
  qs<HTMLButtonElement>("#btn-clear-cache").addEventListener("click", async () => {
    await sendMessage({ type: "CLEAR_CACHE" });
    setStatus("Çeviri önbelleği temizlendi.", "ok");
  });

  // Search & CSV export
  qs<HTMLInputElement>("#vocab-search").addEventListener("input", (e) => {
    renderVocabList((e.target as HTMLInputElement).value);
  });

  qs<HTMLButtonElement>("#btn-export-csv").addEventListener("click", () => {
    if (allSavedWords.length === 0) return;
    const csv = exportSavedWordsToCsv(allSavedWords);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `wordlens-sub-kelimeler-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
}

document.addEventListener("DOMContentLoaded", () => {
  initPopup().catch((err) => {
    setStatus(err instanceof Error ? err.message : "Başlatma hatası.", "err");
  });
});
