# WordLens Sub

<p align="center">
  <strong>İngilizce öğrenme odaklı, YouTube, Netflix ve web dizi/film siteleri için bağlamsal Türkçe altyazı tarayıcı eklentisi.</strong>
</p>

<p align="center">
  <img alt="Manifest V3" src="https://img.shields.io/badge/Manifest-V3-38bdf8?style=flat-square" />
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square" />
  <img alt="Browsers" src="https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Firefox%20%7C%20Tablet-supported-10b981?style=flat-square" />
  <img alt="License" src="https://img.shields.io/badge/License-MIT-f59e0b?style=flat-square" />
</p>

---

## Nedir?

Dizi ve film izlerken çift altyazı (İngilizce + Türkçe) kullanmak dikkati sürekli Türkçeye kaydırır. **WordLens Sub**, altyazının yalnızca **İngilizce** olarak akmasını sağlar; anlamını bilmediğiniz bir kelimeye geldiğinizde:

- **Bilgisayarda (PC):** Fareyle kelimenin üzerine gelerek (`hover`),
- **Tablet / Dokunmatik ekranda:** Kelimeye tek dokunuşla (`tap`),

o kelimenin **bulunduğu cümledeki gerçek Türkçe anlamını** (deyim / *phrasal verb* kalıpları dahil) anında şık bir kartta gösterir.

### Önizleme

| Masaüstü (Fare Hover — Phrasal Verb Tespiti) | Tablet / Dokunmatik (Tap — Deyim & Kaydetme) |
| :---: | :---: |
| ![Masaüstü Hover Önizleme](docs/screenshots/desktop-hover.png) | ![Tablet Dokunmatik Önizleme](docs/screenshots/tablet-touch.png) |

---

## Öne Çıkan Özellikler

- **Saf İngilizce Altyazı Akışı:** Altyazı İngilizce akmaya devam eder; sadece takıldığınız kelimelere bakarsınız.
- **Bağlamsal AI & Phrasal Verb / Deyim Vurgulama:** Gemini Flash API ile kelimenin sözlükteki rastgele anlamı yerine *o cümledeki* anlamını döndürür (`put up with → tahammül etmek`, `break a leg → bol şans!`) ve kalıbı oluşturan tüm kelimeleri birlikte vurgular.
- **Esnek Video Oynatma Kontrolü:**
  - *Varsayılan (Akış Modu):* Video ve alttaki altyazı akmaya devam ederken, açılan anlam kartı okumanız için ekranda sabit kalır.
  - *Otomatik Duraklatma Modu:* Tek tıkla açıldığında kelimeye gelince/dokununca video durur, ayrılınca kaldığı yerden devam eder.
- **PC + Tablet / Dokunmatik Uyumlu:** `PointerEvent` mimarisi ve genişletilmiş dokunma alanlarıyla hem masaüstünde hem dokunmatik ekranlarda (Android Firefox/Edge/Kiwi, dokunmatik Windows laptoplar) rahat kullanılır.
- **Sesli Telaffuz & Kelime Defteri:** Anlam kartındaki ikonlarla tek tıkla İngilizce telaffuz dinleyebilir, kelimeyi **geçtiği cümleyle birlikte** kaydedebilir ve **Anki / CSV** olarak dışa aktarabilirsiniz.
- **IndexedDB Önbellekleme:** Daha önce baktığınız kelime + cümle kombinasyonları anında (`0 ms`) ve ekstra API çağrısı yapmadan açılır.
- **Geniş Site Desteği:** YouTube, Netflix ve HTML5 `<video>` kullanan tüm web siteleri + harici `.srt` / `.vtt` altyazı dosyası yükleme desteği.

---

## Kurulum ve Çalıştırma (Sıfırdan)

### Gereksinimler
- [Node.js](https://nodejs.org/) **v20 veya üzeri** (v22 LTS önerilir)
- Chrome, Edge, Brave veya Firefox tarayıcı

### 1. Repoyu Klonlayın ve Bağımlılıkları Kurun
```bash
git clone https://github.com/hasan3-spec/wordlens-sub.git
cd wordlens-sub
npm install
```

### 2. Eklentiyi Derleyin
```bash
npm run build
```
Derleme tamamlandığında tarayıcıya hazır eklenti klasörleri oluşturulur:
- **Chrome / Edge / Brave / Opera:** `dist/chrome/`
- **Firefox / Android Firefox:** `dist/firefox/`

> Alternatif olarak GitHub Actions sekmesindeki son başarılı koşunun **Artifacts** bölümünden hazır `wordlens-sub-chrome` veya `wordlens-sub-firefox` paketini derlemeden indirebilirsiniz.

---

### 3. Tarayıcıya Yükleyin

#### Google Chrome / Microsoft Edge / Brave (PC)
1. Tarayıcınızın adres çubuğuna `chrome://extensions` (Edge için `edge://extensions`) yazın.
2. Sağ üst köşeden **Geliştirici Modu (Developer Mode)** anahtarını açın.
3. **Paketlenmemiş öğe yükle (Load unpacked)** butonuna tıklayın.
4. Proje içindeki **`dist/chrome`** klasörünü seçin.
5. Tarayıcının sağ üstündeki uzantılar (yapboz) ikonundan **WordLens Sub**'ı sabitleyin.

#### Mozilla Firefox (PC)
1. Adres çubuğuna `about:debugging#/runtime/this-firefox` yazın.
2. **Geçici Eklenti Yükle (Load Temporary Add-on)** butonuna tıklayın.
3. **`dist/firefox/manifest.json`** dosyasını seçin.

#### Tablet / Dokunmatik Ekran
- **Windows dokunmatik laptop / tablet (Surface vb.):** Chrome veya Edge üzerinde `dist/chrome` klasörünü yükleyin; dokunma hareketleri otomatik algılanır.
- **Android Tablet:** `dist/firefox` klasörünü Firefox for Android (veya `dist/chrome` klasörünü Kiwi/Edge Canary) üzerinden yükleyip YouTube/dizi sitelerini tarayıcıdan açın.

---

### 4. İlk Kullanım (Gemini API Anahtarı veya Demo Modu)

1. Tarayıcı araç çubuğundaki **WordLens Sub** ikonuna tıklayın.
2. İki moddan birini seçin:
   - **Gerçek Bağlamsal AI Modu (Önerilen):** [Google AI Studio](https://aistudio.google.com/apikey) üzerinden ücretsiz bir **Gemini API Anahtarı** alın, eklenti ayarlarındaki **Gemini API Anahtarı** alanına yapıştırın ve **Bağlantıyı Test Et** butonuna basın.
   - **Anında Deneme (Demo Modu):** API anahtarı girmeden hemen test etmek için **Demo (Çevrimdışı Test) Modu** anahtarını açın.
3. YouTube veya Netflix'te **İngilizce altyazılı** bir video açın (oynatıcıda İngilizce altyazı `CC` açık olmalıdır).
4. **PC'de** herhangi bir kelimenin üzerine fareyle gelin; **tablette** kelimeye dokunun.

---

## Proje Yapısı

```text
wordlens-sub/
├── src/
│   ├── manifest.json                 # Manifest V3 temel yapılandırması
│   ├── shared/
│   │   ├── types.ts                  # Ortak tipler ve varsayılan ayarlar
│   │   ├── storage.ts                # chrome.storage.local soyutlaması
│   │   └── csv.ts                    # UTF-8 BOM Anki / Excel CSV dışa aktarım
│   ├── background/
│   │   ├── index.ts                  # MV3 Service Worker mesaj yöneticisi
│   │   ├── cache.ts                  # IndexedDB bağlamsal çeviri önbelleği
│   │   └── ai/
│   │       ├── prompt.ts             # Bağlamsal JSON prompt & phrasal verb ayrıştırıcı
│   │       └── providers.ts          # AIProvider arayüzü, GeminiProvider & MockAIProvider
│   ├── content/
│   │   ├── index.ts                  # Site algılama & SPA navigasyon yöneticisi
│   │   ├── harness.ts                # E2E simülasyon başlatıcısı
│   │   ├── adapters/
│   │   │   ├── adapter.ts            # SiteAdapter arayüzü
│   │   │   ├── youtube.ts            # YouTube altyazı adaptörü
│   │   │   ├── netflix.ts            # Netflix altyazı adaptörü
│   │   │   ├── generic.ts            # Evrensel HTML5 <video> & SRT adaptörü
│   │   │   └── srtParser.ts          # SRT / WebVTT ayrıştırıcı
│   │   └── ui/
│   │       ├── tokenizer.ts          # Akıllı İngilizce kelime tokenizer'ı
│   │       ├── playbackController.ts # Güvenli otomatik duraklatma yöneticisi
│   │       ├── popover.ts            # Anlam kartı (telaffuz & kaydetme ikonları)
│   │       └── overlay.ts            # Shadow DOM hover/dokunmatik altyazı katmanı
│   └── popup/
│       ├── popup.html                # Ayarlar & Kelime Defteri arayüzü
│       ├── popup.css
│       └── popup.ts
├── scripts/build.mjs                 # Chrome & Firefox MV3 esbuild derleyicisi
├── tests/
│   ├── unit/                         # Vitest birim testleri
│   ├── e2e/                          # Playwright PC Hover + iPad Touch E2E testleri
│   └── fixtures/                     # Yerel test video oynatıcısı
└── .github/workflows/ci.yml          # GitHub Actions CI & derleme hattı
```

---

## Geliştirme ve Test Komutları

```bash
npm run typecheck   # TypeScript tip kontrolü (tsc --noEmit)
npm test            # Vitest birim testleri
npm run build       # Chrome + Firefox Manifest V3 derlemesi
npm run test:e2e    # Playwright ile PC Hover + Tablet Dokunmatik E2E testleri
npm run verify      # Tüm doğrulama hattını tek komutla çalıştırır
```

> **Not:** E2E testlerini ilk kez çalıştırmadan önce `npx playwright install chromium` komutuyla test tarayıcısını kurun.

---

## Sorun Giderme

- **YouTube/Netflix'te altyazı görünmüyor:** Oynatıcının kendi **İngilizce altyazı (CC)** seçeneğinin açık olduğundan emin olun. Sayfayı yeniledikten sonra eklenti yerleşik altyazıyı devralır.
- **API hatası alıyorum:** Popup ekranında **Bağlantıyı Test Et** butonunu kullanın. Anahtar yoksa veya kota dolduysa geçici olarak **Demo Modu**nu açabilirsiniz.
- **Farklı bir dizi sitesinde altyazı gelmiyor:** Altyazı çubuğundaki **SRT/VTT Yükle** butonuna tıklayarak elinizdeki İngilizce `.srt` veya `.vtt` dosyasını videoya anında bağlayabilirsiniz.

---

## Lisans

Bu proje [MIT Lisansı](LICENSE) altında lisanslanmıştır.
