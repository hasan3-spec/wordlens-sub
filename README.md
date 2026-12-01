# WordLens Sub

<p align="center">
  <strong>İngilizce öğrenme odaklı, YouTube, Netflix ve web dizi/film siteleri için bağlamsal Türkçe altyazı tarayıcı eklentisi.</strong>
</p>

<p align="center">
  <a href="https://github.com/hasan3-spec/wordlens-sub/actions/workflows/ci.yml">
    <img alt="CI & Build" src="https://github.com/hasan3-spec/wordlens-sub/actions/workflows/ci.yml/badge.svg" />
  </a>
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
- **Bağlamsal AI & Phrasal Verb / Deyim Vurgulama:** **Gemini Flash** (düşük gecikmeli `MINIMAL` düşünme) veya **Groq (`llama-3.1-8b-instant` — sıfır düşünme, ~150-200 ms)** ile kelimenin sözlükteki rastgele anlamı yerine *o cümledeki* anlamını döndürür (`put up with → tahammül etmek`, `break a leg → bol şans!`) ve kalıbı oluşturan tüm kelimeleri birlikte vurgular.
- **Esnek Video Oynatma Kontrolü:**
  - *Varsayılan (Akış Modu):* Video ve alttaki altyazı akmaya devam ederken, açılan anlam kartı okumanız için ekranda sabit kalır; fareyi çektiğinizde hızlıca (~0.55 sn) kapanır.
  - *Otomatik Duraklatma Modu:* Tek tıkla açıldığında kelimeye gelince/dokununca video durur, ayrılınca kaldığı yerden devam eder.
- **PC + Tablet / Dokunmatik Uyumlu:** `PointerEvent` mimarisi ve genişletilmiş dokunma alanlarıyla hem masaüstünde hem dokunmatik ekranlarda (Android Firefox/Edge/Kiwi, dokunmatik Windows laptoplar) rahat kullanılır.
- **Sesli Telaffuz & Kelime Defteri:** Anlam kartındaki ikonlarla tek tıkla İngilizce telaffuz dinleyebilir, kelimeyi **geçtiği cümleyle birlikte** kaydedebilir ve **Anki / CSV** olarak dışa aktarabilirsiniz.
- **IndexedDB Önbellekleme:** Daha önce baktığınız kelime + cümle kombinasyonları anında (`0 ms`) ve ekstra API çağrısı yapmadan açılır.
- **Geniş Site ve Gömülü Oynatıcı Desteği:** YouTube (tam ekran dahil), Netflix, `<iframe>` içindeki gömülü film/dizi oynatıcıları (JWPlayer, Video.js, Plyr, Artplayer vb.) ve harici `.srt` / `.vtt` altyazı dosyası yükleme desteği.

---

## Kurulum (Aşama Aşama)

Eklentiyi kurmak için **3 farklı yöntemden** size uygun olanı seçebilirsiniz:

### Gereksinimler (Kaynak Koddan Derleyecekseniz)
- [Node.js](https://nodejs.org/) **v20 veya üzeri** (v22 LTS önerilir)
- Chrome, Edge, Brave veya Firefox tarayıcı

### 1. Projeyi Bilgisayarınıza Alın

#### Yöntem A — Git ile Klonlama (Önerilen)
```bash
git clone https://github.com/hasan3-spec/wordlens-sub.git
cd wordlens-sub
```

#### Yöntem B — ZIP Olarak İndirme (Git Kullanmayanlar İçin)
1. Bu GitHub sayfasında sağ üstteki yeşil **`<> Code`** butonuna tıklayın.
2. **`Download ZIP`** seçeneğine basıp dosyayı indirin.
3. İnen `wordlens-sub-main.zip` dosyasını klasöre çıkartın.
4. Terminal (Windows'ta PowerShell veya Komut İstemi) açıp klasörün içine girin:
   ```bash
   cd wordlens-sub-main
   ```

#### Yöntem C — Derlemeden Hazır Paketi İndirme (Node.js Gerekmez)
1. Yukarıdaki **`Actions`** sekmesine tıklayın ve en üstteki yeşil tikli (`✓`) **`CI & Extension Build`** çalışmasını açın.
2. Sayfanın altındaki **`Artifacts`** bölümünden tarayıcınıza uygun paketi indirin:
   - Chrome / Edge / Brave için: **`wordlens-sub-chrome`**
   - Firefox için: **`wordlens-sub-firefox`**
3. İnen ZIP dosyasını bir klasöre çıkartın ve doğrudan **Adım 3 (Tarayıcıya Yükleyin)** bölümüne geçin.

### 2. Bağımlılıkları Kurun ve Eklentiyi Derleyin (Yöntem A ve B için)
```bash
npm install
npm run build
```
Derleme birkaç saniye içinde tamamlanır ve iki hazır eklenti klasörü üretir:
- **Chrome / Edge / Brave / Opera:** `dist/chrome/`
- **Firefox / Android Firefox:** `dist/firefox/`

---

### 3. Tarayıcıya Yükleyin

#### Google Chrome / Microsoft Edge / Brave (PC)
1. Tarayıcınızın adres çubuğuna `chrome://extensions` (Edge için `edge://extensions`) yazın.
2. Sağ üst köşeden **Geliştirici Modu (Developer Mode)** anahtarını açın.
3. **Paketlenmemiş öğe yükle (Load unpacked)** butonuna tıklayın.
4. Proje içindeki **`dist/chrome`** klasörünü seçin (Yöntem C ile indirdiyseniz çıkarttığınız klasörü seçin).
5. Tarayıcının sağ üstündeki uzantılar (yapboz) ikonundan **WordLens Sub**'ı sabitleyin.

#### Mozilla Firefox (PC)
1. Adres çubuğuna `about:debugging#/runtime/this-firefox` yazın.
2. **Geçici Eklenti Yükle (Load Temporary Add-on)** butonuna tıklayın.
3. **`dist/firefox/manifest.json`** dosyasını seçin.

#### Tablet / Dokunmatik Ekran
- **Windows dokunmatik laptop / tablet (Surface vb.):** Chrome veya Edge üzerinde `dist/chrome` klasörünü yükleyin; dokunma hareketleri otomatik algılanır.
- **Android Tablet:** `dist/firefox` klasörünü Firefox for Android (veya `dist/chrome` klasörünü Kiwi/Edge Canary) üzerinden yükleyip YouTube/dizi sitelerini tarayıcıdan açın.

---

## Çalıştırma ve Kullanım (Aşama Aşama)

### Adım 1 — İlk Ayar (Groq, Gemini veya Demo Modu)
1. Tarayıcı araç çubuğundaki **WordLens Sub** ikonuna tıklayın.
2. En üstteki anahtarın **açık** olduğundan emin olun.
3. Üç ücretsiz seçenekten birini seçin:
   - **Groq — En Hızlı & Düşünmeyen (Önerilen):** [console.groq.com/keys](https://console.groq.com/keys) üzerinden ücretsiz (kredi kartsız) bir `gsk_...` anahtarı oluşturun, eklentide **Sağlayıcı → Groq** seçip anahtarı yapıştırın (`llama-3.1-8b-instant`, ~150–200 ms).
   - **Gemini (Google AI Studio):** [aistudio.google.com/apikey](https://aistudio.google.com/apikey) üzerinden ücretsiz bir `AIza...` veya `AQ....` anahtarı oluşturun, **Sağlayıcı → Gemini** seçip anahtarı yapıştırın (`gemini-flash-lite-latest`).
   - **Anında Deneme (Demo Modu):** API anahtarı almadan hemen denemek için **Demo (Çevrimdışı Test) Modu** anahtarını açın.
4. **Bağlantıyı Test Et** butonuna basıp yeşil **"Bağlantı başarılı"** mesajını görün.

### Adım 2 — Videoyu Başlatın
1. YouTube, Netflix veya herhangi bir HTML5 video sitesinde **İngilizce altyazılı** bir dizi, film ya da video açın.
2. Oynatıcının kendi **İngilizce Altyazı (`CC`)** seçeneğini açın (eklenti bunu otomatik algılayıp etkileşimli katmana dönüştürür).
3. Altyazısı gömülü olmayan bir sitedeyseniz, video altındaki **`SRT/VTT Yükle`** butonuna tıklayıp bilgisayarınızdaki İngilizce `.srt` veya `.vtt` dosyasını seçin.

### Adım 3 — İzlerken Kelimelere Bakın
- **Bilgisayarda (PC):** Anlamını bilmediğiniz kelimenin üzerine fareyle gelin (`hover`). ~60 ms sonra cümle içi Türkçe anlam kartı açılır; deyim/phrasal verb varsa ilgili tüm kelimeler birlikte vurgulanır. Fareyi çektiğinizde kart ~0.55 saniyede temizce kapanır.
- **Tablette / Dokunmatik Ekranda:** Kelimeye tek dokunun (`tap`). Kapatmak için ekranın boş bir yerine dokunun.
- **Video Akışını Yönetme:**
  - Varsayılan olarak video ve İngilizce altyazı akmaya devam ederken açılan anlam kartı okumanız için sabit kalır.
  - Kelimeye bakarken videonun durmasını isterseniz, video altındaki **`Oto-Duraklat`** butonuna (veya eklenti ayarlarına) tek tıkla geçiş yapabilirsiniz.
- **Telaffuz ve Kelime Defteri:**
  - Anlam kartındaki **🔊 (Hoparlör)** ikonuyla İngilizce telaffuzu dinleyin.
  - **🔖 (Kaydet)** ikonuyla kelimeyi *geçtiği cümleyle birlikte* kaydedin.
  - Eklenti popup'ındaki **Kelime Defteri** sekmesinden tüm kelimelerinizi arayın veya tek tıkla **`Anki / CSV İndir`** ile dışa aktarın.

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
