# Kerem Arapçası 2.0 – Geliştirme Planı ve İlerleme

Bu dosya projenin kalıcı planıdır. Her aşamanın sonunda güncellenir.

| Aşama | Konu | Durum |
|---|---|---|
| 1 | Mevcut proje analizi, yedek, yol haritası | **Tamamlandı** (2 Aralık 2026) |
| 2 | Temel altyapı: PWA, Arapça RTL arayüz, navigasyon, veri modeli, yerel depolama, ses altyapısı | **Tamamlandı** (2 Aralık 2026). Açık: yayın adresi (GitHub ayarı), insan sesi kayıtları (isteğe bağlı) |
| 3 | Eğitim sistemi (1.000 kelime, 10 seviye, seviye belirleme, harekeler, ders motoru) | **Tamamlandı** (3 Aralık 2026). Kelimeler Suriyeli kontrolcü onayı bekliyor (K4). |
| 4 | 20 oyun (ortak oyun motoru) | **Tamamlandı** (3 Aralık 2026) |
| 5 | Kerem'in dünyası (avatar, şehir, rozetler) | **Tamamlandı** (3 Aralık 2026). Avatar çizimi basit; Kerem'e özel çizim için referans bekleniyor. |
| 6 | İçerik kütüphanesi (hikâye, şarkı, aile, ses) | **Tamamlandı** (3 Aralık 2026). Metinler Suriyeli kontrolü bekliyor. Sesler cihazın sesiyle; şarkıların insan sesiyle kaydı yok. |
| 7 | Ebeveyn paneli | **Tamamlandı** (3 Aralık 2026). CSV'nin iPhone paylaşım ekranından kaydedilmesi gerçek cihazda denenmedi. |
| 8 | İnternetsiz çalışma ve optimizasyon | **Tamamlandı** (3 Aralık 2026). İnternetsiz çalışma gerçek iPhone'da denenmedi. |
| 9 | Son testler | **Tamamlandı** (3 Aralık 2026). Otomatik testlerin hepsi geçti. Gerçek iPhone testi ve Suriyeli içerik kontrolü bekliyor (bkz. 2h). |

---

## 1. Mevcut proje analizi (Aşama 1)

### 1.1 Kapsam

Bu proje yalnızca **Kerem Arapçası** (harf uygulaması, claude.ai/artifact/DiC46D49cXXc8bT346zCzc) üzerinedir. Hesaptaki diğer Kerem sayfaları ayrı konulardır ve bu projeye dahil değildir.

### 1.2 Başlangıçtaki mimari (v3)

- Tek HTML dosyası (358 satır, 23 KB), saf JavaScript, claude.ai sayfası olarak yayında.
- 28 harf ve örnek kelimeler kodun içine gömülü.
- `localStorage`'da görülen harfler ve yıldız sayısı.
- Ses: claude.ai `tts` sesi, yoksa cihazın Arapça sesi.
- Arayüz Türkçe.

### 1.3 Korunan özellikler

Harf ızgarası ve harf kartı, dört yazılış biçimi, sesli dinleme, parmakla harf çizme, harf bulma oyunu, yıldızlar. Hepsi yeni yapıya taşındı (bkz. Aşama 2).

### 1.4 Teknik değerlendirme

- claude.ai sayfası internetsiz çalışamaz, mikrofon kullanamaz ve iPhone'a uygulama olarak eklenemez. Bu yüzden uygulama **kendi adresinde yayınlanan bir PWA**'ya taşındı.
- Güvenlik ilkesi: Aile fotoğrafları, ses kayıtları ve ilerleme yalnızca cihazda saklanır. Sunucuya hiçbir kişisel veri gitmez. Seslendirme servisi kullanılırsa anahtar uygulamaya konmaz; sesler önceden üretilip dosya olarak paketlenir.

### 1.5 Yedek

- v3: `legacy/kerem-arapcasi-v3.html` (SHA-256 `13b573b3…c33d`). claude.ai'deki eski sayfa değiştirilmedi, çalışmaya devam ediyor.

---

## 2. Aşama 2 – Yapılanlar

**Teknoloji:** Saf JavaScript (ES modülleri), bağımlılık yok, derleme aracı yok. Bakımı ve yayınlaması kolay.

| Modül | Dosya | Durum |
|---|---|---|
| Offline Storage | `app/js/core/db.js` | IndexedDB (ayarlar, öğe istatistikleri, olay günlüğü). Kalıcı depolama izni isteniyor. IndexedDB yoksa uygulama çökmez, panelde uyarı çıkar. |
| Audio Manager | `app/js/core/audio.js` | Sıra: paketlenmiş ses dosyası, sonra cihazın Arapça sesi, sonra sessiz. Normal ve yavaş hız. Eksik sesler panelde listelenir. |
| İçerik | `app/content/*.json`, `app/js/core/content.js` | Harfler, menü ve avatar cümleleri koddan ayrıldı. Açılışta doğrulanıyor. |
| Spaced Repetition Engine | `app/js/engines/srs.js` | 0–6 kutu (aynı oturum, 1, 3, 7, 14, 30, 60 gün). Yanlışta 2 kutu geri. Aynı gün içinde en fazla 1 kutu ilerleme. "İyi biliniyor" için 2 gün ve 2 oyun türü gerekir. |
| Progress Tracker | `app/js/engines/progress.js` | Gösterim, doğru, yanlış, oyun ve beceri bazında sonuçlar, son çalışma, sonraki tekrar, kullanım süresi. |
| Backup and Restore | `app/js/core/backup.js` | JSON yedek. iPhone'da "Dosyalar'a Kaydet". Geri yüklemeden önce doğrulama ve onay adımı. |
| Arayüz | `app/js/screens/*`, `app/styles/app.css` | Tamamen Arapça ve RTL. Açılış ekranı (iPhone'da sesin açılması için tek dokunuş), 10 menülü ana ekran, "kaldığın yer" kartı, harfler, harf kartı, oyunlar. |
| Ebeveyn paneli | `app/js/screens/parent.js` | 1,5 sn basılı tutarak giriş, 4 haneli PIN (cihazda SHA-256 ile saklanır). Özet, harf tablosu, ayarlar (ses hızı, efekt, animasyon), yedek, içerik durumu. |
| Çevrimdışı | `app/sw.js`, `tools/build.mjs` | Tüm dosyalar ilk açılışta önbelleğe alınıyor, sürüm değişince eski önbellek siliniyor. |
| Yazı tipleri | `app/assets/fonts/` | Baloo Bhaijaan 2 (arayüz) ve Noto Naskh Arabic (harfler). Cihazda paketli, OFL lisanslı. |

**Ana menü:** 10 bölümün hepsi görünüyor. Şu an açık olanlar: **حروفي** (Harflerim) ve **ألعابي** (Oyunlarım: Harf avı, Harf çizme). Diğer 8 bölüm kilit simgesiyle görünüyor; dokununca avatar "قريباً" diyor. Bunlar **tamamlanmış sayılmaz**.

**Harf içeriğindeki değişiklikler:**
- Arayüz Türkçeden Arapçaya çevrildi. Biçim etiketleri: لحالو / بالأول / بالنص / بالآخر.
- Her harfe "harf sesi" eklendi (بَ gibi).
- Bazı örnek kelimeler Suriye günlük diline göre değişti: أرنب, صوص, طيارة, عصفور, كلب, ليمونة, موزة, يقطين.
- 28 kaydın tamamı "uzman onayı bekliyor" olarak işaretli.

### Aşama 2 test sonuçları (2 Aralık 2026)

| Test | Sonuç |
|---|---|
| İçerik doğrulama (`npm run check`) | Geçti |
| Tekrar algoritması birim testleri (10 test) | 10/10 geçti |
| Uçtan uca testler (iPhone 13 ekranı, Chromium; 35 kontrol) | 35/35 geçti |

Uçtan uca testin kontrol ettikleri:
- RTL ve Arapça sayfa, 10 menü, yerel yazı tipleri, kilitli bölümlerin davranışı.
- 28 harf, harf biçimlerinin doğruluğu, ses dosyası yokken çökmeme.
- Harf avı: 2 seçenekle başlama, iki yanlıştan sonra ipucu, doğru ve yanlış sayılarının ve yıldızların gerçek cevaplarla birebir eşleşmesi.
- Uygulama kapatılıp açılınca ilerlemenin korunması.
- Ebeveyn paneli: uzun basmayla giriş, PIN, istatistiklerin gerçek veriyle aynı olması.
- Yedek alma, tüm verileri silme, geri yükleme ve bozuk dosyanın reddi.
- İnternet kesikken açılış, harfler, çizim ve yazı tipleri.
- 320, 375, 390 ve 430 px genişliklerde yatay taşma olmaması.
- Tüm düğmelerin en az 44 px olması, konsol hatası olmaması.

Testler sırasında bulunan ve düzeltilen hata: Çocuk çok hızlı art arda dokunursa yanlış cevap "ilk denemede doğru" sayılıp fazladan yıldız veriliyordu.

**Test edilemeyenler:**
- Gerçek iPhone ve Safari: "Ana ekrana ekle", iOS'un depolama davranışı, ses çalma izinleri.
- Ses kalitesi: Henüz ses dosyası yok, yalnızca cihazın Arapça sesi kullanılıyor.

---

## 3. Bekleyen kararlar

| No | Karar | Durum |
|---|---|---|
| K1 | Platform | PWA. Depo: `fadilbalwi/kerem-arapcasi`. Yayın: GitHub Pages (ücretsiz), adres https://fadilbalwi.github.io/kerem-arapcasi/. Depo herkese açık yapılacak (kararınız). Açmak için Settings'te iki elle ayar gerekiyor (README). |
| K2 | Seslendirme | **Yeni karar (3 Aralık 2026):** Azure AI Speech ücretsiz F0 katmanı. Sesler: `ar-SY-AmanyNeural` (avatar, harfler, kelimeler, şarkı sözleri) ve `ar-SY-LaithNeural` (hikâye anlatıcısı). Piper/ClArTTS gibi açık kaynak sesler, kalite yetersiz ve Suriye lehçesi olmadığı için bırakıldı. Kayıt olmayan metinleri cihazın sesi okumaya devam eder. Anahtar bekleniyor. |
| K3 | İsmin yazılışı | **Karar verildi:** كرم. |
| K4 | Suriyeli içerik kontrolcüsü | Bekliyor. 1.000 kelime 100'lük paketlerle kontrol edilecek. |

---

## 2b. Aşama 3 – Yapılanlar (3 Aralık 2026)

- **1.000 kelime**, 20 kategori, Suriye günlük dili (`app/content/words/*.json`). Her kelimede harekeli yazım, Türkçe anlam, örnek cümle, fasih karşılığı ve zorluk var. Tümü `needs_native_review`.
- `tools/check-words.mjs`: sayılar, alanlar ve 1.000 kelimenin benzersizliği. 17 kategori arası tekrar bulundu ve yenileriyle değiştirildi.
- `tools/build-vocab.mjs`: zorluğa göre sıralayıp kategorileri karıştırarak **10 seviye × 100 kelime** üretir (`content/vocab.json`).
- **رحلتي (yolculuk):** 10 seviyelik yol. Her ders 5 yeni kelime kartı (resim, kelime, cümle, yavaş okuma), ardından resimli kontrol ve en fazla 3 tekrar sorusu. Seviye, tüm kelimeleri çalışılıp resimli olanların %80'i en az bir kez doğru bilinince açılır.
- **Seviye testi:** her seviyeden 3 resimli soru, 2/3 doğruyla devam eder. Doğru ya da yanlış gösterilmez. Atlanan seviyelerdeki kelimeler öğrenildi **sayılmaz**.
- **كلماتي:** 20 kategori ve tüm kelimeler. İlk dokunuşta kelime, ikincide cümle okunur. Çalışılmış kelimeler renkli görünür.
- **المراجعة:** tekrar zamanı gelen kelime ve harfler. Tekrar yoksa öğrenilen kelimelerle alıştırma yapılır.
- **Harekeler:** her harf sayfasında fetha, kesra, damme ve sükûn; dokununca okunur.
- **Ortak soru bileşeni** (`ui/quiz.js`): süre ve ceza yok; yalnızca ilk deneme kaydedilir. Aşama 4 oyunları da bunu kullanacak.
- **Resim kuralı:** sıfatlar, konuşma kalıpları ve zaman kelimelerinde emoji yalnızca ipucu (örneğin her gün 📅). Bu üç kategori kartla öğretilir, "وين...؟" sorusuna girmez. Emojisi olmayan 140 kelime de kartla öğretilir.
- **Ebeveyn paneli:** "Kelimeler" sekmesi eklendi: seviye, durum dağılımı, seviye ve kategori tabloları, seviye testi ve seviyeyi elle değiştirme.
- **Hazırlanan içerik:** 50 hikâye (`content/stories/`) ve 20 özgün şarkı (`content/songs/`), `tools/check-library.mjs` ile doğrulandı. Ekranları Aşama 6'da gelecek.

### Aşama 3 test sonuçları
- İçerik doğrulama: harfler, 1.000 kelime, 50 hikâye ve 20 şarkıda sorun yok.
- Birim testleri: 17/17. Yeni testler seviye atama, ders seçimi, seviye tamamlama, tekrar listesi, çeldiriciler, seviye testi ve resimsiz kelimeleri kapsıyor.
- Uçtan uca testler: 35/35 (Aşama 2) ve 31/31 (Aşama 3). Kontroller:
  - ders akışı ve doğru/yanlış kaydı
  - yıldızlar
  - tekrar
  - kategoriler
  - harekeler
  - seviye testi ve atlanan seviyeler
  - ebeveyn sekmesi
  - 320 ve 390 piksel genişlikte taşma olmaması
  - konsol hatası olmaması
- **Gerçek iPhone'da test edilemeyenler:** cihazın Arapça sesinin kelimeleri nasıl okuduğu (özellikle Suriye lehçesindeki "-ِة" sonları), emojilerin iOS'taki görünüşü, dokunma hissi.

**Bilinen sınırlar:**
- Kelimeler, cümleler ve lehçe tercihleri yapay zekâ taslağıdır; Suriyeli bir kontrolcü 100'lük paketlerle onaylamalı (K4). Ajanların kuşkulu bulduğu örnekler: دينة، منخار، جانرك، إدعش…تسعطعش، كازية، مريول، شاليمو.
- Fiiller emojiyle kabaca gösteriliyor. Daha iyi öğretim için özel çizim gerekir.

---

## 2c. Aşama 4 – Yapılanlar (3 Aralık 2026)

**Ortak motor** (`app/js/games/engine.js`):
- Oyun havuzu önce çocuğun gördüğü kelimelerden (tekrar önceliğiyle), yetmezse mevcut seviyeye kadarki kelimelerden kurulur.
- Zorluk her oyunda ayrı ölçülür: ilk denemede 12 doğrudan sonra 3, 40 doğrudan sonra 4 seçenek.
- Oyun sonunda yıldız, oyun istatistiği (`gameStats`) ve olay kaydı tutulur.

**20 oyun ve 16 farklı mekanik** (liste `content/games.json`):

| # | Oyun | Mekanik | Beceri |
|---|---|---|---|
| 1 | صيد الحروف | Harfin adını duy, harfi bul | Dinleme |
| 2 | ارسم الحرف | Parmakla çiz | Yazma |
| 3 | وين الصورة؟ | Kelimeyi duy, resmi bul | Dinleme |
| 4 | أول حرف | Resmin ilk harfini bul | Ses bilgisi |
| 5 | صوت الحرف | Harf sesini (بَ) duy, harfi bul | Ses bilgisi |
| 6 | الحركات | بَ / بِ / بُ ayırt et | Ses bilgisi |
| 7 | عدّ معي | Resimleri say, Arapça rakamı bul | Sayılar |
| 8 | مين الغريب؟ | Gruba uymayanı bul | Kelime ve kategori |
| 9 | لعبة الذاكرة | Kart eşleştirme | Hafıza |
| 10 | وصّل الأشكال | Harfin tek başına biçimi ↔ kelime içi biçimi | Okuma |
| 11 | البالونات | Söylenen harfin balonunu patlat | Dinleme |
| 12 | اسمع الجملة | Cümleyi duy, resmi bul | Anlama |
| 13 | ركّب الكلمة | Harfleri sırayla dizerek kelime kur | Heceleme |
| 14 | رتّب بالسلال | Resmi doğru kategori sepetine koy | Kategori |
| 15 | قطار الحروف | Alfabede sonraki harf | Alfabe |
| 16 | صح ولا غلط؟ | Duyulan kelime resimle aynı mı? | Dinleme |
| 17 | لعبة الظلّ | Gölgenin sahibini bul | Görsel |
| 18 | مين اختفى؟ | Kaybolan resmi hatırla | Hafıza |
| 19 | كمّل الصف | Örüntüyü tamamla | Mantık |
| 20 | شو بيبلّش بـ…؟ | O harfle başlayan resmi bul | Ses bilgisi |

**Ortak kurallar:**
- Süre, can ve ceza yok.
- Yalnızca ilk deneme kaydedilir.
- İkinci yanlıştan sonra doğru cevap parlar.
- "Animasyonları azalt" açıkken balonlar sabit durur.

### Aşama 4 test sonuçları
- Birim testleri 30/30. Her soru oyunu gerçek 1.000 kelimeyle 2, 3 ve 4 seçenekte, 1., 5. ve 10. seviyede denendi. Kontroller: cevap seçeneklerde, seçenekler benzersiz, aynı görünen iki seçenek yok, zorluk doğru.
- Oyun uçtan uca testi 25/25:
  - 18 motor oyunu baştan sona oynandı ve kayıtları doğrulandı.
  - 10 beceri ayrı izleniyor.
  - Zorluk 4 seçeneğe çıkıyor ve ipucu çalışıyor.
  - 320 pikselde hiçbir oyunda taşma yok, konsol hatası yok.
- Önceki uçtan uca testler: 35/35 ve 31/31.
- **Gerçek iPhone'da test edilemeyenler:** balon animasyonunun akıcılığı, hafıza kartlarında hızlı dokunuş hissi, emoji gölgesi (CSS filtresi) görünümü.

---

## 2d. Aşama 5 – Yapılanlar (3 Aralık 2026)

- **Ödül motoru** (`engines/rewards.js`): tüm ödüller yalnızca gerçek kayıtlardan hesaplanır; hiç kullanım yoksa hiçbir ödül yoktur (birim testiyle doğrulandı).
- **مدينتي:** 20 yapı, her kategoriye bir tane.
  - Aşamalar: inşaat 🚧 → 3 kelime → %40 → %80 (bayrak).
  - İlk dokunuşta yapının adı okunur, ikinci dokunuşta o kategorinin kelimeleri açılır.
- **إنجازاتي:**
  - 40 rozet: harf, kelime, ders, oyun, oyun çeşidi, aktif gün, tekrar, çizim, şehir, hikâye ve şarkı.
  - 10 kupa: her seviye tamamlanınca bir tane.
  - 10 kıyafet: toplam yıldızla açılır. Yıldız harcanmaz, satın alma yoktur.
- **Avatar:**
  - Beş ruh hâli: mutlu, sevinçli, düşünceli, şaşkın, uykulu. Saat 20:00'den sonra ana ekranda uykulu görünür.
  - Şapka ve gömlek seçilebilir.
- **Kutlama:** ders, oyun, tekrar ya da çizim bitince yeni kazanılanlar sırayla gösterilir: kupa, rozet, yapı, kıyafet. Konfeti, "Animasyonları azalt" açıkken kapanır. Aynı ödül iki kez kutlanmaz.
- **Kart kelimeleri:** sıfat, konuşma kalıbı ve zaman kelimeleri resimli soruya girmez. Ödüllerde ders kartı görülünce öğrenilmiş sayılırlar; böylece bu yapılar da büyüyebilir. Ebeveyn paneli yine yalnızca doğru cevapları sayar.

### Aşama 5 test sonuçları
- Birim testleri 36/36 (ödül motoru için 6 yeni test).
- Dünya uçtan uca testi 18/18:
  - Başlangıçta ödül yok.
  - Bir dersten sonra tam olarak "ilk kelime" ve "ilk ders" kutlanıyor.
  - Aynı ödül ikinci kez kutlanmıyor.
  - Seviye 1 bitince kupa 1 geliyor; yıldızla kıyafet açılıyor.
  - Kilitli kıyafet seçilemiyor; avatar şapkası ana ekranda görünüyor.
  - Taşma ve konsol hatası yok.
- Diğer uçtan uca testler: 35/35, 31/31, 25/25.
- **Gerçek iPhone'da test edilemeyenler:** konfeti animasyonunun akıcılığı, avatar SVG'sinin küçük ekranda netliği.

---

## 2e. Aşama 6 – Yapılanlar (3 Aralık 2026)

- **قصصي:** 50 hikâye seviye sırasıyla.
  - Sahne sahne okunur: emoji resim, metin, ileri/geri, "kendi kendine oku" düğmesi.
  - Sonunda 2-3 resimli soru sorulur; dinlenen hikâye yıldızla işaretlenir.
  - Kayıt dosyası varsa (`stories/<id>-<sahne>.mp3`) o çalınır.
- **أغانيّ:** 20 özgün şarkı.
  - Her satır önce okunur, sonra satırın melodisi Web Audio ile çalar. Satırlar karaoke gibi vurgulanır.
  - Melodiler JSON'daki notalardan üretilir; ses dosyası gerekmez.
  - **Sınır:** şarkıyı söyleyen bir insan sesi yok. Kayıt eklenirse kullanılabilecek şekilde adlandırıldı.
- **عيلتي:**
  - Ebeveyn panelinin "Aile" sekmesinden kişi eklenir: Kerem'in seslenişi (hazır seçenekler: بابا، ماما، تيتا…) ve fotoğraf.
  - Fotoğraf 640 piksele küçültülür, JPEG'e çevrilir (konum bilgisi atılır) ve **yalnızca cihazdaki IndexedDB'de** saklanır.
  - Silme işlemi onay ister.
  - Çocuk ekranı: fotoğrafa dokununca "هاد بابا" der.
  - İki oyun var: "وين…؟" (fotoğrafı bul) ve aile hafıza kartları.
  - Yedek dosyası aile fotoğraflarını da içerir; panelde bu not var.
- **Ses yöneticisi:** sesin bitmesini bekleyen `playWait` eklendi; hikâye ve şarkılarda kullanılıyor.
- **Düzeltilen hata:** hızlı ekran geçişinde geç yüklenen ekran (ör. hikâye rafı) yeni ekranın üstüne yazabiliyordu. Artık her ekran kendi kabına çiziliyor. Regresyon testi eklendi.
- Ana menüdeki 10 bölümün hepsi açık.

### Aşama 6 test sonuçları
- Birim testleri 39/39. Yeni testler nota frekanslarını, ayrıştırmayı ve 20 şarkının tüm notalarının çalınabilir olduğunu kontrol ediyor.
- Kütüphane uçtan uca testi 23/23:
  - Bir hikâye baştan sona okundu ve soruları cevaplandı; kaydı ve rozeti oluştu.
  - Bir şarkı sonuna kadar çaldı; karaoke vurgusu doğru.
  - Ebeveyn panelinden 3 aile üyesi eklendi; fotoğraf küçültüldü.
  - Aile oyunları oynandı; onaylı silme çalıştı.
  - **Hiçbir dış adrese istek gitmedi.**
  - Hızlı ekran geçişi, taşma ve konsol hatası kontrolleri geçti.
- Diğer uçtan uca testler: 35/35, 31/31, 25/25, 18/18.
- **Gerçek iPhone'da test edilemeyenler:**
  - iOS'ta cihaz sesinin bitiş olayının (onend) güvenilirliği; zaman aşımı yedeği var.
  - Sessiz modda Web Audio melodisi: iPhone'un yan tuşu sessizdeyse melodi duyulmayabilir.
  - Kameradan/galeriden fotoğraf seçimi ve HEIC dönüşümü.

## 2f. Aşama 7 – Yapılanlar (3 Aralık 2026)

- **Raporlar sekmesi:** son 7 veya son 30 gün seçilebilir.
  - Özet kartları: kullanım süresi, oyun, öğrenilen kelime, doğruluk. Her biri önceki dönemle karşılaştırılır.
  - Grafikler: günlük dakika ve günlük doğru/yanlış (lejantlı). Altında "tablo olarak göster" seçeneği var.
  - Oyun analizi (oynama, doğruluk, son oynama), beceri tablosu, en çok zorlanılan kelimeler.
  - Bütün sayılar cihazdaki gerçek olay kaydından hesaplanır; örnek veya tahmini veri yoktur.
- **CSV dışa aktarma:** kelime ve harf durumu (1.028 satır) ve olay günlüğü. Excel'de Türkçe karakterler bozulmasın diye BOM eklendi.
- **Yönetim ayarları:**
  - Oyunları tek tek açıp kapatma. Kapatılan oyun çocuğun listesinden kalkar.
  - Odak kategorileri: oyunlar seçilen kategorilerden sorar. Kategori çok darsa tüm kelimelere döner.
  - "Önce tekrar": ders, unutulmaya başlanan kelimelerle (en fazla 5) başlar.
- **Hatırlatıcı:** iPhone'da ana ekrana eklenen web uygulaması internetsiz zamanlanmış bildirim gönderemez. Bu durum panelde açıkça yazıyor; sahte bir hatırlatıcı eklenmedi.

### Aşama 7 test sonuçları
- Birim testleri 44/44. Yeni testler günlük seri, dönem karşılaştırması, oyun ve beceri tabloları ile CSV kaçışlarını kontrol ediyor.
- Ebeveyn paneli uçtan uca testi 17/17 (`tests/e2e-parent.cjs`):
  - Bilinen geçmiş veriler yüklendi. Raporda 7 günde 17 dk ve %75 doğruluk, 30 günde 57 dk görüldü; elle hesapla aynı.
  - Sütun ipuçları doğru. İki CSV dosyası indirildi ve içerikleri doğru.
  - Kapatılan 2 oyun listeden kalktı. Odak kategorisi seçilince oyun yalnızca hayvanlardan sordu.
  - "Önce tekrar" açıkken dersin ilk sorusu tekrar kelimesiydi.
  - 320 ve 390 px genişlikte taşma yok, konsol hatası yok.
- Diğer uçtan uca testler: 35/35, 31/31, 25/25, 18/18, 23/23.
- **Gerçek iPhone'da test edilemeyenler:** CSV'nin paylaşım ekranından "Dosyalar'a Kaydet" ile kaydedilmesi.

## 2g. Aşama 8 – Yapılanlar (3 Aralık 2026)

- **İlk açılış paketi:** 68 dosya, 859 KB. `tools/build.mjs` 3 MB'ı aşarsa yayını durdurur.
- **Ses kayıtları için ayrı paket:**
  - Harf, avatar ve menü kayıtları küçük olduğu için ilk açılışta indirilir.
  - Kelime, cümle, hikâye ve şarkı kayıtları ilk açılışa girmez. Panel → İçerik → "İnternetsiz kullanım için indir" ile cihaza alınır; ilerleme ve hata sayısı gösterilir.
  - Şu an hiç kayıt yok; panelde "cihazın Arapça sesi kullanılıyor" yazar.
- **Düzeltilen hata:** her güncellemede, sonradan önbelleğe alınan kayıtlar siliniyordu. Artık ayrı ve kalıcı bir önbellekte duruyorlar.
- **Güvenli güncelleme:** yeni sürüm oyunun veya hikâyenin ortasında yüklenmez. Çocuk ana ekrana döndüğünde sayfa kendiliğinden yenilenir.
- **Yedek hatırlatması:** öğrenme kaydı varsa ve hiç yedek alınmamışsa ya da son yedek 7 günden eskiyse:
  - Özet sekmesinde uyarı ve "Şimdi yedek al" düğmesi çıkar.
  - Yedek sekmesi işaretlenir.
  - Yedek alınınca uyarı kalkar.
- **Panel metinleri:** "ilerideki aşamada eklenecek" gibi artık doğru olmayan notlar kaldırıldı.

### Aşama 8 test sonuçları
- Birim testleri 47/47 (yedek hatırlatma kuralı eklendi).
- İnternetsiz çalışma testi 21/21 (`tests/e2e-offline.cjs`):
  - Bağlantı kesikken 38 ekranın hepsi açıldı: 20 oyun, ders, seviye testi, şehir, rozetler, ilk ve son hikâye, ilk ve son şarkı, aile.
  - Uygulamanın kendi dosyaları için başarısız istek sıfır. Yazı tipleri yüklü.
  - Test kayıtları ilk açılış paketine girmedi; panelden indirildi ve internetsiz okundu.
  - Yeni sürüm yayınlandı: oyun ekranında sayfa yenilenmedi, ana ekranda yenilendi. Eski önbellek silindi, indirilen kayıtlar kaldı.
  - Yedek uyarısı doğru zamanda çıktı ve kalktı. Konsol hatası yok.
  - İnternetsiz açılış (masaüstü Chromium) 115 ms. iPhone'daki süre ölçülmedi.
- Diğer uçtan uca testler: 35/35, 31/31, 25/25, 18/18, 23/23, 17/17.
- **Gerçek iPhone'da test edilemeyenler:**
  - Ana ekrana eklenmiş uygulamanın uçak modunda açılması.
  - iOS'un uzun süre kullanılmayan web uygulamalarının verilerini silip silmediği. Bu yüzden yedek hatırlatması var.
  - Büyük kayıt paketinin iPhone depolama sınırına takılıp takılmadığı (henüz kayıt yok).

## 2h. Aşama 9 – Son testler ve teslim raporu (3 Aralık 2026)

**Sürüm 2.0.0.**

### Bu aşamada yapılanlar
- **Güvenlik politikası (CSP):** tarayıcı yalnızca uygulamanın kendi dosyalarını yükler; dış adrese istek gönderilemez. Test edildi: örnek bir dış istek engellendi.
- **Gizlilik denetimi** (`tools/check-privacy.mjs`): her derlemede ve GitHub'daki yayın adımında çalışır. Dış adres, izleme, reklam, uzaktan kod, satır içi betik veya bağlantı bulursa yayını durdurur.
- **Ad:** ana ekranda, sekme başlığında ve uygulama bildiriminde كرم (K3).
- Hata ekranındaki satır içi kod kaldırıldı (CSP ile uyumlu).

### Son test sonuçları
| Test | Sonuç |
|---|---|
| İçerik, kelime, kütüphane ve gizlilik denetimleri | Geçti |
| Birim testleri | 47/47 |
| Temel uçtan uca (harfler, panel, yedek, internetsiz) | 35/35 |
| Kelimeler, dersler, seviye testi | 31/31 |
| 20 oyun | 25/25 |
| Şehir, rozetler, kupalar, kıyafetler | 18/18 |
| Hikâyeler, şarkılar, aile | 23/23 |
| Ebeveyn raporları ve yönetim | 17/17 |
| İnternetsiz çalışma, kayıt paketleri, güncelleme, yedek hatırlatması | 21/21 |
| Son kontrol: ilk ders, CSP, dış istek yok, düğme adları, 44 px dokunma alanı, iPhone SE | 14/14 |
| **Toplam uçtan uca** | **184/184** |

Testler Chromium'da iPhone SE ve iPhone 13 ekran boyutlarıyla yapıldı. Bu bir iPhone değildir; Safari ve iOS davranışı farklı olabilir.

### Gerçek iPhone'da test edilemeyenler
1. Safari'de "Ana Ekrana Ekle" ile kurulum, simge ve tam ekran açılış.
2. Uçak modunda açılış ve kullanım.
3. Cihazın Arapça sesi: hangi ses seçiliyor, Suriye lehçesine yakınlığı, bitiş olayının güvenilirliği.
4. Yan tuş sessizdeyken şarkı melodileri.
5. Parmakla harf çizmenin hassasiyeti ve 4 yaşındaki bir çocuğun dokunuşları.
6. Fotoğraf seçimi (kamera/galeri, HEIC).
7. Yedek dosyasının ve CSV'nin "Dosyalar'a Kaydet" ile kaydedilmesi, yedekten geri yükleme.
8. iOS'un uzun süre açılmayan web uygulamasının verilerini silip silmediği.
9. Gerçek cihazdaki açılış hızı ve pil kullanımı.

**Öneri:** Kurulumdan sonra bu 9 maddeyi 20 dakikada deneyin ve sonuçları bana yazın; çıkan sorunları düzeltirim.

### Uygulamanın kullanıma açılması için sizden gerekenler
1. **Yayın (zorunlu):** GitHub'da depoyu herkese açık yapın ve Pages kaynağını "GitHub Actions" seçin (README'de adım adım). Ardından Actions → "Yayınla" → "Re-run". Adres: https://fadilbalwi.github.io/kerem-arapcasi/
2. **İçerik kontrolü (önemli):** 1.000 kelime, 50 hikâye ve 20 şarkı Suriyeli bir kişi tarafından kontrol edilmeli (K4).
3. **İsteğe bağlı:** insan sesi kayıtları (dosya adları `app/assets/audio/README.md` içinde) ve Kerem'e özel avatar için referans.

## 2i. Seslendirme hazırlığı (sürüm 2.1.0, 3 Aralık 2026)

**Metin envanteri ve F0 planı** (`npm run voices:plan`):

| Grup | Dosya | Karakter | Ses |
|---|---|---|---|
| Harfler (ad, ses, örnek kelime, 4 hareke) | 196 | 637 | Amany |
| Avatar cümleleri (harfe özel sorular dahil) | 74 | 1.533 | Amany |
| Menü, oyun adları ve soruları, kategoriler, şehir, rozet, kupa, kıyafet | 197 | 3.122 | Amany |
| Kelimeler (kelime, örnek cümle, "وين…؟") | 3.000 | 35.785 | Amany |
| Hikâyeler (başlık, sahneler, sorular, cevap seçenekleri) | 854 | 21.137 | Laith |
| Şarkı sözleri (başlık, satırlar) | 143 | 2.900 | Amany |
| **Toplam** | **4.464** | **65.114** | |

- Azure ücretsiz katmanı ayda 500.000 karakter verir. SSML etiketlerinin de sayıldığı en kötü durumda bile tüm iş yaklaşık 195.000 karakter tutar; bu, sınırın %40'ı.
- Betiğin aylık tavanı 450.000. Tavan aşılacaksa istek gönderilmez.
- F0 dakikada 20 istekle sınırlı. Bu yüzden 20'ye kadar klip tek istekte üretilip sessizliklerden bölünüyor: 225 istek, yaklaşık 14 dakika.

**Üretim betiği** (`tools/gen-voices.mjs`):
- `AZURE_SPEECH_KEY` ve `AZURE_SPEECH_REGION` ile çalışır.
- Çocuk için yavaş konuşma: harfler %25, kelimeler %15, hikâyeler %12, diğerleri %10 yavaş.
- Her klibin ses yüksekliği ayrı ayarlanır. Çıktı MP3, 24 kHz, mono.
- Kaldığı yerden devam eder; metni değişen dosyayı yeniden üretir. İnsan kaydı olan dosyanın üzerine yazmaz (`tools/human-audio.json`).
- Bitince önbellek listesini ve `docs/SOUNDS.md`'yi (her dosyanın kaynağı ve lisansı) günceller.

**Uygulamada yapılan düzeltmeler** (kayıtlar doğru çalsın diye):
- Birden fazla parçalı sesler ayrı kayıtlarla sırayla çalınır. Örnek: kelime + "ilk harfi ne?"; "yeni rozet!" + rozetin adı. Önceden kayıt eklenince ikinci parça kaybolacaktı.
- Oyun soruları, doğru/yanlış, rozet, kupa, kıyafet, hikâye cevap seçenekleri ve şarkı satırına dokunma artık kendi kayıt dosyasını kullanıyor.
- Ebeveyn panelinde seslerin yapay zekâ ile üretildiği açıkça yazıyor (Microsoft kuralı).
- Aile isimleri hiçbir zaman Azure'a gönderilmez; onları cihaz okur.

**Testler:**
- Birim 53/53. Sahte bir Azure sunucusuyla uçtan uca üretim testi yapıldı: 10 istekle 196 harf kaydı, bölme, ses yüksekliği, karakter defteri, ikinci çalıştırmada sıfır istek.
- Uçtan uca 191/191. Yeni kontrol: testlerde uygulamanın istediği her kayıt seslendirme listesinde ve metni aynı. Bu kontrol iki gerçek hatayı yakaladı (tren oyunu dosya adı, ödül duyurusu).
- İnternetsiz çalışma testinde indirme adımı bir kez zaman aşımına uğradı; iki tekrarda yeniden oluşmadı. İzleniyor.

**Açık:**
- Azure anahtarı ve bölgesi bekleniyor. Gerçek Azure çıktısı henüz duyulmadı ve test edilmedi.
- Wikimedia Commons ve Lingua Libre: bu ortamdan yapılan her istek "çok fazla istek" (429) hatası aldı. İnsan kaydı bulunamadı; harfler şimdilik Azure ile üretilecek.

---

## 4. Hedef mimari (Aşama 3 ve sonrası)

```
app/
  js/core/       depolama, ses, içerik, ayarlar, yedek          (hazır)
  js/engines/    srs, progress (hazır) · vocabulary, lesson, game, story, city, achievements, family (gelecek)
  js/screens/    ekranlar
  content/       words/<kategori>.json, levels.json, stories/, songs/, badges.json, city.json
  assets/        fonts (hazır), icons (hazır), audio, images
tools/           build, serve, içerik doğrulama, simge üretimi
tests/           birim ve uçtan uca testler
```

**Kelime kaydı (Aşama 3):**

```json
{
  "id": "w0101", "category": "animals", "level": 1, "difficulty": 1,
  "ar_msa": "قطة", "ar_syr": "بسّة", "ar_vowelled": "بِسّة", "tr": "kedi",
  "image": "animals/cat.svg", "audio": "words/w0101.mp3",
  "sentence": { "ar": "البسّة عم تشرب حليب", "audio": "sent/w0101.mp3", "tr": "Kedi süt içiyor" },
  "related": ["w0102"], "games": ["find-picture", "memory", "balloon"],
  "review": "needs_native_review"
}
```

İlerleme verisi içerikten ayrı tutulur. Bir kelimenin görseli veya sesi değişince tüm oyunlar yenisini kullanır, öğrenme geçmişi korunur.

**Depolama riski:** iOS, ana ekrana eklenmiş PWA verisini genelde korur ama garanti vermez. Ebeveyn panelinde tek dokunuşla yedek alınabiliyor. Bir sonraki adımda haftalık yedek hatırlatması eklenecek.

**Boyut:** İlk açılış paketi 859 KB (bütçe 3 MB). Görseller emoji olduğu için dosya yok. Kelime, hikâye ve şarkı kayıtları eklenirse ilk açılışa girmez; panelden ayrıca indirilir (bkz. 2g).

---

## 5. Yol haritası

| Aşama | Teslimat | Bağımlılık |
|---|---|---|
| 3 | 1.000 kelimelik Suriye Arapçası taslağı (100'lük paketler), 10 seviye, seviye belirleme oyunu, ders motoru, harekeler, "كلماتي" ve "المراجعة" bölümleri | K4 (kontrol) |
| 4 | Ortak oyun motoru ve 20 oyun. Zorluk 2'den 4 seçeneğe çıkar, süre ve ceza yok. | Aşama 3 |
| 5 | Kerem'e özel avatar (duygu durumları, kıyafetler), 20 yapılı şehir, 40 rozet, 10 kupa | K3, avatar referansı |
| 6 | 50 hikâye, 20 şarkı sözü ve basit melodi, aile bölümü, seslendirmeler | K2, aile materyalleri |
| 7 | Haftalık ve aylık raporlar, kategori ve oyun analizi | Aşama 3–4 |
| 8–9 | İçerik paketleri, boyut optimizasyonu, gerçek iPhone testleri | Tümü |

**Açık sınırlar:**
- **Görseller:** Somut isimlerin çoğu açık lisanslı ikon setiyle (OpenMoji, CC BY-SA 4.0) karşılanabilir. Fiiller, sıfatlar ve duygular için özel çizim gerekir.
- **Şarkılar:** Söz ve basit melodi üretebilirim. Şarkı söylenen kayıt için insan sesi veya lisanslı müzik gerekir.

---

## 6. Sizden gereken materyaller

| # | Materyal | Ne zaman |
|---|---|---|
| 2 | GitHub'da depoyu herkese açık yapmak ve Pages kaynağını "GitHub Actions" seçmek (README'de adım adım) | **Şimdi.** iPhone'a kurulum için |
| 3 | Suriyeli içerik kontrolcüsü | Aşama 3 |
| 4 | Avatar referansı: yüz fotoğrafı veya tarif (saç, göz, sevdiği renkler ve kıyafet) | Aşama 5 |
| 5 | Aile listesi: kişinin adı, Kerem'in ona nasıl seslendiği (بابا، تيتا، خالو…), birer fotoğraf. Fotoğraflar yalnızca iPhone'a ebeveyn panelinden yüklenecek. | Aşama 6 |
| 6 | Ses kayıtları: avatar cümleleri ve 28 harf. Metin listesi `app/content/voice-lines.json` ve `letters.json` içinde, dosya adları `app/assets/audio/README.md` içinde. | Ne kadar erken, o kadar iyi |
| 8 | Kerem'in sevdiği şeyler (oyuncak, hayvan, yemek, çizgi film) | Aşama 3 ve 6 |

---

## 7. İlerleme günlüğü

**2 Aralık 2026 – Aşama 1**
- Mevcut uygulama incelendi ve `legacy/` klasörüne yedeklendi.
- Mimari, eksikler, güvenlik ve yol haritası belirlendi.

**2 Aralık 2026 – Aşama 2**
- PWA iskeleti, Arapça RTL arayüz, 10 menülü ana ekran, geçici avatar.
- IndexedDB depolama, ses yöneticisi, içerik dosyaları ve doğrulama.
- Tekrar algoritması, ilerleme takibi, PIN'li ebeveyn paneli, yedekleme ve geri yükleme.
- Çevrimdışı önbellek ve yerel yazı tipleri.
- Testler: içerik doğrulama geçti, 10/10 birim testi, 35/35 uçtan uca kontrol.
- Açık işler: yayın adresi (GitHub deposu gerekli), ses dosyaları (K2), gerçek iPhone testi.

**3 Aralık 2026 – Depo ve Aşama 3**
- Kod `fadilbalwi/kerem-arapcasi` deposuna gönderildi. GitHub Pages yayın iş akışı eklendi; depo ayarı bekleniyor.
- İsim كرم, ses için cihazın sesi (ücretsiz) kullanılıyor.
- Aşama 3 tamamlandı (yukarıda 2b). Hikâye ve şarkı metinleri hazırlandı.
- Aşama 4 tamamlandı (yukarıda 2c): 20 oyun ortak motorla çalışıyor.
- Aşama 5 tamamlandı (yukarıda 2d): şehir, 40 rozet, 10 kupa, kıyafetler, kutlamalar.
- Aşama 6 tamamlandı (yukarıda 2e): hikâyeler, şarkılar, aile bölümü.
- Aşama 7 tamamlandı (yukarıda 2f): raporlar, grafikler, CSV, oyun ve kategori yönetimi.
- Aşama 8 tamamlandı (yukarıda 2g): internetsiz tam gezinti, kayıt paketleri, güvenli güncelleme, yedek hatırlatması.
- Aşama 9 tamamlandı (yukarıda 2h): CSP, gizlilik denetimi, son testler (47 birim + 184 uçtan uca), sürüm 2.0.0. Yayın GitHub ayarını bekliyor.
- Seslendirme hazırlığı (yukarıda 2i): Azure F0 planı, üretim betiği, kayıtların doğru çalması için düzeltmeler. Anahtar bekleniyor.
