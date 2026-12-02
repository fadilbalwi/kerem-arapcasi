# Kerem Arapçası

Kerem için Arapça öğrenme uygulaması. iPhone'da ana ekrana eklenen, internetsiz çalışan bir web uygulaması (PWA).
Bağımlılık yok: saf JavaScript, derleme aracı gerekmez.

- Uygulama: `app/` (yayınlanacak klasör budur)
- İçerik (harfler, menü, avatar cümleleri): `app/content/*.json`
- Ses dosyaları: `app/assets/audio/` (adlandırma: `app/assets/audio/README.md`)
- Plan ve ilerleme: `docs/PLAN.md`

## Komutlar

```bash
npm run build     # ses dizini + çevrimdışı önbellek listesini üretir (her değişiklikten sonra)
npm run serve     # http://localhost:4173
npm test          # içerik doğrulama + birim testleri + uçtan uca testler
```

## Yayınlama (Cloudflare Pages veya Netlify)

1. `npm run build` çalıştırın ve değişiklikleri GitHub'a gönderin.
2. Barındırma servisinde bu depoyu bağlayın. Derleme komutu: boş. Yayın klasörü: `app`.
3. iPhone'da Safari ile adresi açın → Paylaş → **Ana Ekrana Ekle**.
4. Uygulamayı bir kez internet varken açın; sonra internetsiz çalışır.

## Gizlilik

Reklam, takip, dış bağlantı ve sunucuya veri gönderimi yoktur. Tüm ilerleme yalnızca cihazda (IndexedDB) tutulur.
Yedek dosyası yalnızca ebeveynin seçtiği yere kaydedilir.
