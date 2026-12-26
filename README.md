# QA Telemetry Tool

Android oyunlarında bölüm denemelerini oyun ekranından ayrılmadan kaydeden bir test uygulaması. Her deneme için sonuç, süre, not, batarya sıcaklığı ve cihazın RAM kullanımı saklanır. Shizuku erişimi varsa uygulama öndeki pencerenin kare sunum zamanlarını da izler.

## İlk test

1. Google hesabınla giriş yap. **Ayarlar** sekmesinde diğer uygulamaların üzerinde gösterme iznini ver.
2. FPS ölçmek istiyorsan **Ana sayfa → Oyun FPS ölçümünü kur** adımlarını izle. [Shizuku](https://shizuku.rikka.app/guide/setup/) ayrı kurulur. Android 11 ve üzerinde kablosuz hata ayıklama ile eşleştirilebilir. Telefon yeniden başlatıldığında servisi tekrar başlat.
3. **Proje seç ve başla** ile bir proje aç. Oyuna geçip yüzen panele dokun. Bölümü −/+ ile, renk eşiklerinde kullanılacak FPS hedefini hedef satırından seç.
4. **Başlat** ile denemeyi başlat. **LOSE** aynı bölümde kalır, **WIN** bir sonraki bölüme geçer. Bir sonraki denemeyi elle başlat. Duraklatma ve hızlı not sırasında geçen süre kayda katılmaz.
5. **Projeler** bölümünden kayıtları düzenle veya Google Sheets’e aktar. **Analiz** ekranında proje bazında kazanma oranını, ortalama süreyi, FPS geçmişini ve kayıp sayısı yüksek bölümleri incele.

## Ölçümün kapsamı

- Ana sayfadaki Hz, uygulama arayüzünün yenileme ritmidir. Oyun sırasında gösterilen FPS, SurfaceFlinger katmanındaki benzersiz sunum zamanlarından hesaplanır. Oyun motorunun dahili sayacıyla farklılık gösterebilir.
- Katman seçimi öndeki uygulamayı izler. Deneme sırasında uygulama değiştirmek ölçümü etkileyebilir. Bazı cihazlarda veya oyunlarda kare zamanları okunamayabilir.
- Drop, alışılmış kare aralığına göre belirgin şekilde geciken bir sunum olayıdır. Tek bir uzun gecikme birden fazla kayıp kare olarak sayılmaz.
- Ölçüm alınamadığında panel sebebini gösterir. Bu denemeler FPS ortalamasına katılmaz. Sıcaklık bataryaya, RAM değeri cihazın tamamına aittir.

## Veriler ve izinler

Oturumlar ve ayarlar cihazda tutulur. Google Sheets aktarımını kullanıcı başlatır. Projeye özel bir Sheets hedefi varsa genel ayarın önüne geçer. Her aktarım projenin tüm denemelerini kullanarak LD, DEV ve ALL DATA tablolarını yeniler.

> **Aktarımdan önce** hedef sekmedeki `A:H`, `J:O` ve `Q:Y` sütunlarının temizleneceğini göz önünde bulundur. Bu alanlardaki elle girilmiş içerikler silinir. İlk deneme için boş bir e-tablo kullan.

Panel, Android ön plan servisiyle çalışır. Shizuku ek sistem yetkisi sağlar. Yalnızca güvendiğin uygulamalara bu yetkiyi ver. FPS dışındaki ölçümler için Shizuku gerekmez.

## Geliştirme ortamı

Android hedefi için React Native CLI 0.89, TypeScript ve Kotlin kullanılır. Yüzen panel ve oyun telemetrisi Android’e özeldir. Depodaki iOS iskeleti bu özellikleri desteklemez.

- Node.js 22.11 veya üzeri, npm ve JDK 17
- Android SDK Platform 37, Build Tools 37.0.0, NDK 28.2.13676358 ve CMake 3.22.1
- Minimum Android API 24. Gerçek oyun ölçümleri için fiziksel cihaz önerilir.

### Google yapılandırması

Kendi dağıtımın için Google Cloud projesinde Sheets API’yi etkinleştir. [Android giriş yapılandırmasında](https://react-native-google-signin.github.io/docs/setting-up/android) `com.qatelemetrytool` paket adını ve kullandığın imzalama sertifikasının SHA-1 değerini kaydet. Web OAuth istemci kimliğini `src/config/googleAuth.ts` içindeki `WEB_CLIENT_ID` alanına yaz. İstemci sırrı veya erişim jetonu ekleme.

### Yerel çalıştırma

Proje kökünde bağımlılıkları yükle ve Metro’yu başlat.

```sh
npm ci
npm start
```

İkinci terminalde bağlı Android cihazına kur.

```sh
npm run android
```

### Kontroller

```sh
npx tsc --noEmit
npm run lint -- --max-warnings 0
npm test -- --runInBand
```

Jest testleri giriş ekranını, deneme özetlerini ve Sheets için oluşturulan hücreleri kontrol eder. Gerçek Google yetkilendirmesi, katman seçimi ve panel davranışı fiziksel cihazda doğrulanmalıdır.

### Bağımsız test APK’sı

Windows PowerShell ile proje kökünden çalıştır.

```powershell
Set-Location android
.\gradlew.bat :app:assembleRelease
```

Çıktı `android/app/build/outputs/apk/release/app-release.apk` konumundadır. Mevcut release yapılandırması Android debug anahtarını kullanır. Mağaza yayını için ayrı üretim imzası ve buna uygun OAuth kaydı gerekir.

## Kod yapısı

| Dizin | Sorumluluk |
| --- | --- |
| `src/screens`, `src/components` | Uygulama ekranları, proje seçimi ve grafikler |
| `src/context`, `src/hooks` | Oturum, hesap, izinler ve canlı veri akışı |
| `src/services` | Yerel depolama, analiz ve Sheets tabloları |
| `src/native` | React Native ile Android arasındaki çağrılar ve olaylar |
| `android/app/src/main/java/com/qatelemetrytool/overlay` | Panel, ön plan servisi, sayaç ve kayıt kuyruğu |
| `android/app/src/main/java/com/qatelemetrytool/telemetry` | Donanım okumaları, Shizuku ve kare zamanları |
| `android/app/src/main/aidl` | Shizuku servisinin süreçler arası arayüzü |
