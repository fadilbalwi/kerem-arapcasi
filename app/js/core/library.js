// Hikâye ve şarkı kütüphanesi: content/stories/*.json ve content/songs/songs.json (ilk açılışta yüklenir).
export const library = { stories: [], songs: [], loaded: false };
const FILES = ["content/stories/stories-a.json", "content/stories/stories-b.json"];

export async function loadLibrary() {
  if (library.loaded) return library;
  try {
    const parts = await Promise.all(FILES.map((f) => fetch(f).then((r) => r.json())));
    library.stories = parts.flatMap((p) => p.stories).sort((a, b) => a.level - b.level || a.id.localeCompare(b.id));
    library.songs = (await (await fetch("content/songs/songs.json")).json()).songs;
    library.loaded = true;
  } catch (e) { console.warn("Kütüphane yüklenemedi", e); }
  return library;
}
