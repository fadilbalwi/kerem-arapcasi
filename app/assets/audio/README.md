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
