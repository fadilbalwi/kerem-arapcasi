# Kerem Arabic 2.0 – Geliştirme Planı ve İlerleme

Bu dosya projenin kalıcı planıdır. Her aşamanın sonunda güncellenir.

| Aşama | Konu | Durum |
|---|---|---|
| 1 | Mevcut proje analizi, yedek, yol haritası | **Tamamlandı** (2 Aralık 2026) |
| 2 | Temel altyapı (PWA, RTL arayüz, veri modeli, yerel depolama, ses altyapısı) | Başlatılamadı: K1–K4 kararları bekleniyor |
| 3 | Eğitim sistemi (1.000 kelime, 10 seviye, alfabe, tekrar motoru) | Bekliyor |
| 4 | 20 oyun (ortak oyun motoru) | Bekliyor |
| 5 | Kerem'in dünyası (avatar, şehir, rozetler) | Bekliyor |
| 6 | İçerik kütüphanesi (hikâye, şarkı, aile, ses) | Bekliyor |
| 7 | Ebeveyn paneli | Bekliyor |
| 8 | İnternetsiz çalışma ve optimizasyon | Bekliyor |
| 9 | Son testler | Bekliyor |

---

## 1. Mevcut proje analizi

### 1.1 Bulunan projeler

Hesapta Kerem ile ilgili üç sayfa var. Yalnızca biri Arapça eğitim uygulaması:

| Sayfa | Ne olduğu | Bu projeyle ilişkisi |
|---|---|---|
| **Kerem Arapçası** (claude.ai/artifact/DiC46D49cXXc8bT346zCzc) | 28 harf öğreten tek sayfalık uygulama | **Geliştirilecek mevcut uygulama** |
| KEREM 4.0 (claude.ai/artifact/HYUdr2S9LGuN5q1cS863ey) | Doğum günü partisi uygulaması (misafir girişi, bilgi yarışması, hafıza oyunu, tebrik defteri, fotoğraf albümü, zaman kapsülü) | Eğitim uygulaması değil. Hafıza oyunu, ses kaydı ve PIN'li yönetici paneli fikirleri yeniden kullanılabilir. |
| Kerem 4 Yaşında (claude.ai/artifact/UuytB5eQv4Z6AuBJmJA66U) | Doğum günü kutlama sayfası (pasta, balon) | İlgisiz. Balon patlatma animasyonu Oyun 5'te referans olabilir. |

### 1.2 Kerem Arapçası: mimari

- **Teknoloji:** Tek HTML dosyası (358 satır, 23 KB). Saf JavaScript, framework yok, derleme adımı yok.
- **Barındırma:** claude.ai Artifact sayfası. Sürüm geçmişi claude.ai'de tutuluyor (v1–v3).
- **Veri:** 28 harf, kod içine gömülü bir dizi. Her harfte harf, Türkçe ad, Arapça ad, örnek kelime, Türkçe anlam, emoji, bağlanma bilgisi var. Harekeli ad ve kelime listesi ayrı dizilerde tutuluyor.
- **Depolama:** `localStorage` içinde tek anahtar (`elifba`): görülen harfler ve yıldız sayısı.
- **Ses:** Önce claude.ai'nin `tts` sesi, yoksa cihazın Arapça sesi. Efektler Web Audio ile üretiliyor.
- **Arayüz dili:** Türkçe. Harf ızgarası RTL, sayfanın geri kalanı LTR.

### 1.3 Çalışan özellikler (korunacak)

1. 28 harf ızgarası ve harf kartı: büyük harf, Arapça ve Türkçe ad, dört yazılış biçimi (bağlanmayan 6 harf doğru işaretli).
2. Harf ve örnek kelime için sesli dinleme (harekeli metinle doğru telaffuz).
3. Parmakla harf çizme tahtası (zorunlu değil, eğlence amaçlı kalabilir).
4. 10 soruluk "harfi bul" oyunu (yanlışta ceza yok, tekrar deneme var).
5. Yıldız ödülü ve cihazda ilerleme kaydı.

### 1.4 Gereksinimlere göre eksikler

| Gereksinim | Mevcut durum |
|---|---|
| Tamamen Arapça, sesli navigasyon | Yok. Arayüz Türkçe. |
| 1.000 kelime, 20 kategori, 10 seviye | Yok. Sadece 28 örnek kelime var. |
| Suriye lehçesi | Yok. Kelimeler standart Arapça. |
| Seviye belirleme, akıllı tekrar | Yok |
| 20 oyun | 1 oyun var |
| Avatar, şehir, rozetler | Yok. Sadece yıldız sayacı var. |
| Hikâye, şarkı, aile bölümü | Yok |
| Mikrofonla tekrar | Yok. Artifact sayfası mikrofona erişemiyor (bkz. 1.5). |
| Ebeveyn paneli (PIN, istatistik, yedek) | Yok |
| İnternetsiz çalışma | Yok. Sayfa claude.ai üzerinden açılıyor. |
| Kaliteli, tutarlı ses | Kısmi. Ses cihaza ve tarayıcıya göre değişiyor, iPhone'da yapay ses kullanılıyor. |

### 1.5 Teknik değerlendirme

**Mevcut platform yeni hedefleri taşıyamaz.** claude.ai Artifact sayfası tanıtım ve deneme için iyi, ancak:

- Service worker çalışmıyor, bu yüzden **internetsiz kullanım mümkün değil**.
- Mikrofon kaydına izin yok. Bu da **konuşma egzersizini engelliyor**.
- iPhone'da ana ekrana gerçek uygulama gibi eklenemiyor, claude.ai'ye giriş gerektiriyor.
- `localStorage` ve `tts` sesi iPhone'da güvenilir değil (`tts` Safari'de ve mobil uygulamada yok).

**Performans:** Mevcut sayfa hafif (23 KB) ve hızlı. 1.000 kelime, görseller ve seslerle toplam boyut 150–300 MB olabilir. Bu yüzden içerik ilk kurulumda paketler halinde indirilip cihazda saklanmalı.

**Güvenlik:**
- Mevcut sayfa hiçbir kişisel veri toplamıyor, dış servise veri göndermiyor. Sorun yok.
- Aile fotoğrafları ve ses kayıtları için kural: **yalnızca cihazda (IndexedDB) saklanacak**, sunucuya hiç yüklenmeyecek. Yedek dosyası ebeveynin kendi cihazında kalacak.
- Seslendirme servisi kullanılırsa API anahtarı uygulamada değil, yalnızca sesleri üretme aşamasında kullanılacak. Uygulama hazır ses dosyalarıyla çalışacak.

**Karar gerektiren tutarsızlık:** Doğum günü uygulamasında isim **كرم** (Karam/Kerem) yazılmış, yeni brifte **كريم** (Karim/Kerim). Bunlar farklı isimler. Seslendirmeye başlamadan netleşmeli (K3).

### 1.6 Yedekleme

- Mevcut uygulamanın v3 kopyası: `legacy/kerem-arapcasi-v3.html` (SHA-256 `13b573b3…c33d`).
- claude.ai sürüm geçmişi (v1–v3) korunuyor. Mevcut sayfa değiştirilmedi.
- Proje klasörü yerel git deposu olarak başlatıldı. **Bu bulut oturumu geçicidir.** Kalıcı olması için bir GitHub deposuna gönderilmesi gerekiyor (K1).

---

## 2. Aşama 2'ye başlamadan gereken kararlar

| No | Karar | Önerim | Neden |
|---|---|---|---|
| K1 | Platform ve barındırma | **iPhone'a eklenen PWA**, özel GitHub deposu + ücretsiz statik barındırma (Cloudflare Pages veya Netlify) | İnternetsiz çalışır, mikrofon kullanır, ana ekrandan açılır. Native iOS uygulaması Mac, Xcode ve yıllık 99 USD Apple geliştirici hesabı ister; bu aşamada gereksiz. |
| K2 | Seslendirme | **Karma model:** (a) Avatarın yaklaşık 60 sabit cümlesi ve harf sesleri Suriyeli bir yakın veya öğretmen tarafından kaydedilir. (b) 1.000 kelime, örnek cümle ve hikâyeler Microsoft Azure'un Suriye Arapçası nöral sesleriyle (ar-SY) bir kez üretilip uygulamaya paketlenir. | Suriye lehçesine özel, lisanslı ve kaliteli **hazır çocuk sesi bildiğim kadarıyla yok**. Azure'un ar-SY sesleri yetişkin sesi ama gerçek Suriye lehçesi. Tahmini metin hacmi yaklaşık 150.000 karakter; ücretsiz kotaya sığması beklenir. Fiyat ve ses listesi hesap açılırken doğrulanmalı. **Ücretli servis olduğu için onayınız gerekli.** |
| K3 | İsmin yazılışı | كرم mi, كريم mi? | Tüm sesli mesajlar ("شاطر يا ...") buna göre üretilecek. |
| K4 | Dil uzmanı | Suriyeli bir kişi her 100 kelimelik paketi kontrol etsin | Lehçe içeriğini tek başıma "doğrulanmış" sayamam. Her kelimede "uzman onayı bekliyor" işareti olacak. |

---

## 3. Hedef mimari

**Teknoloji:** Mevcut uygulama gibi saf JavaScript (ES modülleri) + Vite derleme + Workbox service worker. Framework eklemiyorum: mevcut kod sade ve hızlı, çocuk uygulaması için ağır bir kütüphaneye gerek yok.

```
kerem-arabic/
  app/                 Uygulama kodu
    core/              Depolama, ses yöneticisi, olay sistemi, yönlendirme
    engines/           vocabulary, lesson, game, alphabet, srs, story, city, achievements, family, progress
    games/             20 oyun (her biri ortak oyun motorunu kullanır)
    ui/                Ortak bileşenler (kart, buton, avatar, kutlama)
    parent/            Ebeveyn paneli (PIN korumalı, ayrı bölüm)
  content/             Kod dışı içerik (JSON)
    words/             20 kategori dosyası
    letters.json  stories/  songs/  levels.json  badges.json  city.json  voice-lines.json
  assets/              Görseller ve sesler (içerik paketleri)
  tools/               İçerik doğrulama ve ses üretim betikleri
  tests/               Otomatik testler
  legacy/              Eski sürüm yedeği
  docs/PLAN.md         Bu dosya
```

**Kelime kaydı (örnek):**

```json
{
  "id": "w0101", "category": "animals", "level": 1, "difficulty": 1,
  "ar_msa": "قطة", "ar_syr": "بسّة", "ar_vowelled": "بِسّة", "tr": "kedi",
  "image": "animals/cat.svg", "audio": "words/w0101.mp3",
  "sentence": { "ar": "البسّة عم تشرب حليب", "audio": "sent/w0101.mp3", "tr": "Kedi süt içiyor" },
  "related": ["w0102"], "games": ["find-picture", "memory", "balloon"],
  "review": { "status": "needs_native_review" }
}
```

İlerleme verisi içerikten ayrı tutulur (IndexedDB). İçerik güncellenince öğrenme geçmişi kaybolmaz.

**Akıllı tekrar:** Her kelimenin 0–6 arası bir kutusu var. Kutular sırasıyla aynı oturum, 1, 3, 7, 14, 30 ve 60 güne karşılık gelir. Doğru cevap kelimeyi bir kutu ileri, yanlış cevap iki kutu geri götürür. "İyi biliniyor" durumu için en az 2 farklı gün ve 2 farklı oyun türünde doğru cevap gerekir. Günlük ders karışımı: yaklaşık %30 yeni, %40 zayıf, %30 eski kelime.

**Depolama güvenliği:** IndexedDB + `navigator.storage.persist()` isteği. iOS, ana ekrana eklenmiş PWA verisini genelde korur, ancak garanti vermez. Bu yüzden ebeveyn panelinde **tek dokunuşla yedek dosyası** alınacak, haftalık yedek hatırlatması olacak.

---

## 4. Yol haritası

| Aşama | Teslimat | Bağımlılık |
|---|---|---|
| 2 | PWA iskeleti, Arapça RTL ana ekran (10 menü, sesli simgeler), IndexedDB, ses yöneticisi (normal ve yavaş hız, eksik ses yedeği), mevcut 28 harfin yeni yapıya taşınması | K1 |
| 3 | 1.000 kelimelik Suriye Arapçası taslağı (100'lük paketler), 10 seviye, seviye belirleme oyunu, tekrar motoru, harekeler | K4 (kontrol) |
| 4 | Ortak oyun motoru ve 20 oyun. Zorluk 2'den 4 seçeneğe çıkar, süre sınırı ve ceza yok. | Aşama 3 |
| 5 | Avatar (SVG, 6–8 duygu durumu), 20 yapılı şehir, 40 rozet, 10 kupa | K3, avatar referansı |
| 6 | 50 hikâye metni, 20 şarkı sözü ve basit melodi, aile bölümü | K2, aile materyalleri |
| 7 | PIN'li ebeveyn paneli, grafikler, haftalık ve aylık rapor, dışa aktarma | Aşama 3–4 |
| 8–9 | İnternetsiz test, boyut optimizasyonu, regresyon testleri | Tümü |

**Açık sınırlar:**
- **Görseller:** Somut isimlerin büyük kısmı açık lisanslı bir ikon setiyle (OpenMoji, CC BY-SA 4.0) karşılanabilir. Fiiller, sıfatlar ve duygular için özel çizim gerekecek. Önce kapsama oranını ölçüp raporlayacağım.
- **Şarkılar:** Söz ve basit melodi üretebilirim. Profesyonel, şarkı söylenen kayıt için bir insan sesi veya lisanslı müzik gerekir.
- **iPhone testi:** Testleri iPhone boyutlarında Safari ile uyumlu tarayıcı motorunda yapacağım. Gerçek iPhone'daki son kontrolü sizin yapmanız gerekecek.

---

## 5. Sizden gereken materyaller

| # | Materyal | Ne zaman | Not |
|---|---|---|---|
| 1 | K1–K4 kararları | Aşama 2 öncesi | |
| 2 | GitHub hesabı ve bu oturuma bağlı, boş, özel bir depo (örnek ad: `kerem-arabic`) | Aşama 2 öncesi | Kodun kalıcı saklanması için |
| 3 | Suriyeli içerik kontrolcüsü | Aşama 3 | 100 kelimelik paketlerle |
| 4 | Kerem'in avatarı için referans: bir yüz fotoğrafı veya tarif (saç, göz rengi, sevdiği renkler, sevdiği kıyafet) | Aşama 5 | Fotoğraf yalnızca çizim referansı olarak kullanılır, uygulamaya konmaz |
| 5 | Aile listesi: kişinin adı, Kerem'in ona nasıl seslendiği (بابا، تيتا، خالو…), birer fotoğraf | Aşama 6 | Fotoğraflar sadece iPhone'a ebeveyn panelinden yüklenecek, hiçbir sunucuya gitmeyecek |
| 6 | Sesli kayıtlar: avatar cümleleri ve 28 harf (metin listesi tarafımdan hazırlanacak) | Aşama 6 | Bir yakının veya öğretmenin telefonla kaydı yeterli |
| 7 | Azure hesabı ve Speech anahtarı (K2 onaylanırsa) | Aşama 6 | Anahtarı sohbete yazmayın, güvenli form ile istenecek |
| 8 | Kerem'in sevdiği şeyler (oyuncak, hayvan, yemek, çizgi film) | Aşama 3 ve 6 | Hikâyeleri kişiselleştirmek için |

---

## 6. İlerleme günlüğü

**2 Aralık 2026 – Aşama 1**
- Üç Kerem sayfası incelendi. Eğitim uygulamasının "Kerem Arapçası" olduğu tespit edildi.
- Mimari, çalışan özellikler, eksikler, performans ve güvenlik değerlendirildi (bölüm 1).
- Mevcut uygulama `legacy/` klasörüne yedeklendi. Canlı sayfa değiştirilmedi.
- Hedef mimari, veri modeli, tekrar algoritması ve yol haritası belirlendi.
- Testler: Bu aşamada kod değişikliği olmadığı için test çalıştırılmadı. Yedeğin bütünlüğü SHA-256 ile kaydedildi.
- Açık: K1–K4 kararları, GitHub deposu.
