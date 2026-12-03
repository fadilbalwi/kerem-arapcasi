// Çevrimdışı ve bakım yardımcıları: yedek hatırlatması ve büyük ses kayıtlarının isteğe bağlı indirilmesi.
// Küçük ve her zaman gereken dosyalar ilk açılışta önbelleğe alınır (sw.js). Kelime, hikâye ve şarkı
// kayıtları eklendiğinde boyutu büyüyeceği için ebeveyn panelinden ayrıca indirilir.

export const BACKUP_EVERY_DAYS = 7;

/** Yedek hatırlatması: hiç öğrenme kaydı yoksa hatırlatma yok; varsa 7 günden eski veya hiç alınmamış yedek uyarılır. */
export function backupStatus(lastBackupAt, activity, now = Date.now()) {
  if (!activity) return { due: false, days: null };
  if (!lastBackupAt) return { due: true, days: null };
  const days = Math.floor((now - lastBackupAt) / 864e5);
  return { due: days >= BACKUP_EVERY_DAYS, days };
}

/** content/audio-index.json içindeki isteğe bağlı kayıtlar (ilk açılışta önbelleğe alınmayanlar). */
export async function optionalAudio() {
  try { const r = await fetch("content/audio-index.json"); return r.ok ? ((await r.json()).optional || []) : []; } catch { return []; }
}

const url = (f) => new URL("assets/audio/" + f, location.href).href;

/** Kaç isteğe bağlı kaydın cihazda hazır olduğunu sayar. */
export async function cachedCount(files) {
  if (!("caches" in window)) return 0;
  let n = 0;
  for (const f of files) if (await caches.match(url(f), { ignoreSearch: true })) n++;
  return n;
}

/** Eksik kayıtları indirir; service worker her başarılı yanıtı önbelleğe yazar. */
export async function downloadAudio(files, onProgress = () => {}) {
  let done = 0, failed = 0;
  for (const f of files) {
    if (!(await caches.match(url(f), { ignoreSearch: true }))) {
      try {
        const r = await fetch(url(f));
        if (!r.ok) failed++;
        else if (!navigator.serviceWorker?.controller) (await caches.open("kerem-media")).put(url(f), r);
      } catch { failed++; }
    }
    onProgress(++done, files.length);
  }
  return { done, failed };
}
