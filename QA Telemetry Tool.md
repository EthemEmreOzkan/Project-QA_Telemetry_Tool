---
tags:
  - proje
  - kisisel
  - rol/dev
  - android
durum: aktif
baslangic: "13.12.26"
---

# QA Telemetry Tool — Mobil Uygulama Geliştirme Projesi

| Alan | Bilgi |
| :--- | :--- |
| **Ders** | Mobil Uygulama Geliştirme |
| **Öğrenci** | Ethem Emre Özkan (`212923062`) |
| **Başlangıç Tarihi** | `13.12.26` |
| **Durum** | `v0.1 Tamamlandı (Çekirdek + Overlay + Sheets + Koyu HUD Hazır)` |
| **Platform** | Android (`React Native CLI` + `TypeScript` + `Kotlin Native Modules`) |
| **Lokal Dizin** | `Desktop/Mobile_App/QATelemetryTool` |

---

> [!important] 🎯 Proje Bağlamı, Problem ve Çözüm
> - **Problem:** Oyun geliştirme süreçlerinde QA testlerini hızlandırmak için kullanılan oyun içi telemetri araçları, Play Store'a yüklenen **AAB (Release)** paketlerinde kapatılmak zorundadır. Yayındaki bir oyunun belirli bir level'ında performans veya metrik şüphesi oluştuğunda göz kararı test yapılmakta ve stabil veri toplanamamaktadır.
> - **Çözüm:** Oyun içine gömülü bir SDK yerine, yayındaki (Store) herhangi bir Android oyunu **dışarıdan** ölçebilen bağımsız bir **QA Telemetri Uygulaması** geliştirmek.

---

## 1. Kapsam ve Özellikler

- **Google Hesabı ile Giriş (Auth):** Kullanıcı kendi Google hesabıyla oturum açar.
- **Manuel Level Takibi (Overlay):** Oyunun üzerinde yüzen kompakt kontrol panelinden **Level Start** ve **Win / Lose (Bitiş)** butonlarına elle basılarak level süresi ve sonucu kaydedilir.
- **Zorunlu Donanım & Performans Ölçümleri:**
  - **FPS Ölçümü:** Android `Choreographer` tabanlı anlık/ortalama FPS ve frame drop takibi.
  - **Cihaz Sıcaklığı:** Batarya sıcaklığı (`BatteryManager`) ve termal durum (`PowerManager` Thermal API).
  - **Donanım / Bellek:** Kullanılabilir ve tüketilen RAM (`ActivityManager.MemoryInfo`).
- **Yerel Kayıt Yönetimi (CRUD):** Test oturumlarını uygulama içinde listeleme, düzenleme (Level adı, Win/Lose durumu, QA notu), silme ve filtreleme.
- **Google Sheets Aktarımı:** Toplanan metriklerin kullanıcının belirlediği Google Sheets dosyasına otomatik satır bazlı aktarılması.
- **Ek Özellik *(Opsiyonel / Son Faz)*:** Bug yakalamak için son 10 saniyenin ekran kaydını alan (`MediaProjection`) klip modülü *(temel kapsam ve rubrik puanları tamamen bittikten sonra eklenecek)*.

---

## 2. Güncel Durum

- **13.12.26 (Başlangıç):** Proje kurulumu tamamlandı, geliştirmeye hazır.
- **13.12.26 (v0.1):** Faz 0–4 ve Faz 5 (UI/UX, Proje Klasörleri, Dynamic Island HUD, 3-Tablo Biçimlendirmeli Google Sheets) tamamlandı. Yarın Sheets canlı doğrulama, Release APK, sunum notları ve istenirse Faz 6 (10 sn Clip) ile devam edilecek.

---

## 3. Görevler (Geliştirme Yol Haritası)

> [!todo]- 💻 Faz 0: Temel Doğrulama ve Hazırlık
> - [x] `AGENTS.md` dosyasını `QATelemetryTool` klasörünün içine taşı.
> - [x] Telefonu USB ile bağla, `adb devices` ile doğrula ve `npm run android` ile boş şablonu telefonda aç.
> - [x] `src/` klasör mimarisini oluştur (`screens`, `components`, `hooks`, `services`, `context`, `native`, `types`).

> [!todo]- 💻 Faz 1: Navigasyon, UI İskeleti ve CRUD *(Rubrik: 35 Puan)*
> - [x] `@react-navigation/native` (Stack + Bottom Tabs) kurulumu.
> - [x] Ekranların tasarlanması: `LoginScreen`, `DashboardScreen`, `SessionsScreen`, `SessionDetailScreen`.
> - [x] Yerel veritabanı (`@react-native-async-storage/async-storage`) ile **CRUD** altyapısını kur (Ekle, Listele, Güncelle, Sil).
> - [x] Manuel test kaydı ekleme (Level Adı, Start/Win-Lose sonucu, Süre, QA Notu) ile tüm UI akışını mock verilerle doğrula.

> [!todo]- 💻 Faz 2: Google Login ve Google Sheets API *(Rubrik: 20 Puan)*
> - [x] Google Cloud Console'da proje aç, Google Sheets API'yi etkinleştir, Android OAuth Client ID (Debug SHA-1) oluştur.
> - [x] `@react-native-google-signin/google-signin` ile gerçek giriş/çıkış ve oturum kalıcılığı (`AuthContext`).
> - [x] Google Sheets API v4 servisini yaz ve yerel kayıtları proje bazlı otomatik sekmeye 3-tablo (`LD + DEV + ALL DATA`) ve görsel biçimlendirmeyle aktar (`Synced / Pending` rozeti).

> [!todo]- 💻 Faz 3: Native Android Modülleri — Telemetri & FPS *(Rubrik: 15 Puan + Core)*
> - [x] Kotlin Native Module köprüsünü oluştur (`TelemetryModule.kt` & `TelemetryPackage.kt`).
> - [x] Batarya sıcaklığı (`BatteryManager`), Termal durum + `getThermalHeadroom` (`PowerManager`) ve RAM (`ActivityManager`) okuyucularını yaz.
> - [x] `Choreographer` + `VirtualDisplay` (piksel okumasız `32×32`) FPS & takılma (drop) sayacını yaz ve JS tarafına 1 Hz veri akışı sağla.

> [!todo]- 💻 Faz 4: Floating Overlay ve Manuel Level Kontrolü
> - [x] `SYSTEM_ALERT_WINDOW` izni kontrolü ve yönlendirme ekranı.
> - [x] `ForegroundService` ile oyun üzerinde yüzen, sürüklenebilir ve küçültülebilir **Dynamic Island** kontrol paneli.
> - [x] Overlay butonları: Proje seçimi (mevcut klasör / yeni proje / projesiz) → **Start Level** → Süre & Telemetri toplama başlar → **Win** veya **Lose** → Oturum kaydedilir ve özet (Avg/Max Temp, Avg FPS, Drops, Avg RAM, Süre) oluşur.

> [!todo]- 💻 Faz 5: Final Cilalama, Release APK ve Sunum
> - [x] UI/UX gözden geçirme (oyun kokpit koyu teması, `Image` profil fotoğrafı, Proje Klasörleri, filtre çipleri, `RefreshControl`, yükleme/hata/boş durumlar, Android safe-area uyumu).
> - [ ] `gradlew assembleRelease` ile bilgisayardan bağımsız çalışan Release APK al ve gerçek bir Play Store oyununda test et.
> - [ ] Sunum notlarını ve kod anlatım akışını hazırla.

> [!todo]- 💻 Faz 6: Ek Özellik *(Zaman Kalırsa)*
> - [ ] `MediaProjection` + `MediaCodec` ile son 10 saniyelik dairesel ekran kaydı (Clip) modülü.

---

## 4. Değerlendirme Kriterleri (100 Puan Rubrik)

| No | Değerlendirme Kriteri | Puan | Projedeki Karşılığı | Durum |
| :-: | :--- | :-: | :--- | :-: |
| 1 | Projenin çalışması ve temel işlevler | 15 | Overlay, manuel Start/Win-Lose, FPS/Sıcaklık/RAM ölçümü, Sheets aktarımı | ✅ |
| 2 | React Native temel bileşenlerinin doğru kullanımı | 10 | `FlatList`, `TextInput`, `Modal`, `Switch`, `Pressable`, `Image`, `ActivityIndicator`, `RefreshControl` | ✅ |
| 3 | Ekranlar ve Navigation | 5 | `@react-navigation/native` (Auth Stack + Bottom Tabs + Detail Stack) | ✅ |
| 4 | State ve React Hooks kullanımı | 10 | `useState`, `useEffect`, `useRef`, `useCallback`, `useMemo`, `useContext`, custom hooks (`useTelemetry`, `useOverlayControl`) | ✅ |
| 5 | Veri ekleme / silme / güncelleme / listeleme (CRUD) | 10 | Yerel depolamada (`AsyncStorage`) Oturum + Proje Klasörü yönetimi | ✅ |
| 6 | API veya veri kaynağı entegrasyonu | 10 | Google Sheets API v4 (REST) — proje sekmesi + 3 tablo + görsel biçimlendirme | ✅ |
| 7 | Login giriş kısmının olması | 10 | Google Sign-In (`@react-native-google-signin/google-signin`) + oturum kalıcılığı | ✅ |
| 8 | Kullanıcı arayüzü ve kullanılabilirlik (UI/UX) | 10 | Koyu oyun kokpit teması, Dynamic Island HUD, proje klasörleri, boş/hata durumları | ✅ |
| 9 | Kod kalitesi ve proje mimarisi | 10 | `src/` altında katmanlı yapı + saf Kotlin telemetri/overlay ayrımı | ✅ |
| 10 | Proje sunumu ve öğrencinin koduna hâkimiyeti | 10 | React yaşam döngüsü, CRUD akışı ve Kotlin-JS köprüsünü net açıklayabilme | ⬜ |
| | **TOPLAM** | **100** | | |

---

## 5. Proje Klasör & Dosya Rehberi (`QATelemetryTool`)

> [!info]- 📁 Sık Çalışacağın Dosyalar ve Klasörler
> - **`App.tsx`**: Uygulamanın ana giriş bileşeni. Navigation ve Context sağlayıcılarını (Providers) buraya bağlayacağız.
> - **`src/`** *(Biz oluşturacağız)*: Tüm TypeScript ekranları, bileşenler, hook'lar ve servisler bu klasör altında toplanacak.
> - **`android/`**: Native Android projesi.
>   - `android/app/src/main/AndroidManifest.xml`: Overlay (`SYSTEM_ALERT_WINDOW`), Foreground Service ve internet izinlerinin ekleneceği dosya.
>   - `android/app/src/main/java/...`: FPS, Sıcaklık, RAM ve Overlay için yazılacak **Kotlin Native Modülleri** burada yaşayacak.
>   - `android/app/build.gradle`: Android SDK sürümleri, Google Sign-In ve Release APK ayarlarının yapıldığı dosya.
> - **`package.json`**: Yüklü npm paketlerinin, React Native sürümünün ve `npm run android` gibi scriptlerin bulunduğu merkezi dosya.
> - **`AGENTS.md`**: Antigravity için proje kurallarını ve bağlamını tutacağımız dosya *(Not: `QATelemetryTool` kök dizinine taşınmalı)*.

> [!note]- 📂 Arka Plan / Dokunmana Gerek Olmayan Dosyalar
> - **`index.js`**: React Native'in uygulamayı başlattığı en alt giriş noktası (`App.tsx`'i çağırır). Genelde dokunulmaz.
> - **`app.json`**: Uygulamanın teknik adını (`name`, `displayName`) tutar.
> - **`tsconfig.json`**: TypeScript derleyici ayarları.
> - **`metro.config.js` / `babel.config.js`**: Kod paketleyici (bundler) ayarları. Sadece özel eklenti gerekirse açılır.
> - **`node_modules/`**: İndirilen tüm JS kütüphaneleri. **Asla elle düzenlenmez ve Git'e atılmaz.**
> - **`ios/` & `Gemfile` & `.bundle/`**: iOS derlemesi içindir. Proje Android-only olduğu için bunlara hiç dokunmayacağız.
> - **`__tests__/` & `jest.config.js`**: Birim testleri (unit test) içindir.
> - **`.eslintrc.js` / `.prettierrc.js` / `.gitignore`**: Kod stili ve Git hariç tutma kuralları.
