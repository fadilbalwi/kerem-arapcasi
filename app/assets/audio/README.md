# Ses dosyaları

Uygulama önce buradaki dosyaları çalar. Dosya yoksa cihazın Arapça sesine geçer, o da yoksa sessiz devam eder.
Dosya ekledikten sonra `node tools/build.mjs` çalıştırın.

| Klasör | Dosya adı | İçerik |
|---|---|---|
| letters/ | `L02-name.mp3` | Harf adı (بَاءْ) |
| letters/ | `L02-sound.mp3` | Harf sesi (بَ) |
| letters/ | `L02-word.mp3` | Örnek kelime (بَطّة) |
| lines/ | `welcome.mp3`, `great.mp3` … | Avatar cümleleri (content/voice-lines.json) |
| lines/ | `where_letter-L02.mp3` | "وين حرف الباء؟" |
| menu/ | `letters.mp3` … | Menü adları (content/menu.json → id) |
| games/ | `hunt.mp3`, `trace.mp3` | Oyun adları |

Format: MP3, mono, 44.1 kHz, 64–96 kbps, başta ve sonda en fazla 0,1 sn sessizlik.

## Kelimeler (Aşama 3)
Metinler `app/content/words/<kategori>.json` dosyalarında.
- `words/<id>.mp3`: kelime (`vow` alanı), örnek `words/animals-001.mp3`
- `words/<id>-s.mp3`: örnek cümle (`sent` alanı)
- `words/<id>-q.mp3`: "وين ...؟" sorusu
- `cats/<kategori>.mp3`: kategori adı (`categories.json` içindeki `ar`)
- `letters/<Lxx>-fatha|kasra|damma|sukun.mp3`: harekeli harf sesi
Dosya yoksa cihazın Arapça sesi okur.

## Paketleme (Aşama 8)
- `letters/`, `lines/`, `menu/`, `games/`, `cats/`: küçük dosyalar; uygulama ilk açıldığında otomatik olarak önbelleğe alınır.
- `words/`, `stories/`, `songs/`: büyük olabilir; ilk açılışa girmez. Ebeveyn paneli → İçerik → "İnternetsiz kullanım için indir" ile cihaza alınır. İnternet varken çalınan kayıt da kendiliğinden saklanır.
- İndirilen kayıtlar uygulama güncellenince silinmez. Bir kaydı **aynı adla değiştirirseniz** cihazdaki eski kopya kalır; yeni kayda yeni ad verin veya uygulamayı silip yeniden kurun.
- İlk açılış paketi 3 MB'ı geçerse `tools/build.mjs` hata verir.
