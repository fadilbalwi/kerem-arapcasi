// Kelime içeriği: content/vocab.json (tools/build-vocab.mjs üretir). Arayüz koduna kelime gömülmez.
export const vocab = { cats: [], catById: new Map(), words: [], byId: new Map(), levels: 0, loaded: false };

export async function loadVocab() {
  try {
    const r = await fetch("content/vocab.json");
    if (!r.ok) throw new Error(r.status);
    const v = await r.json();
    vocab.cats = v.categories; vocab.words = v.words; vocab.levels = v.levels;
    vocab.catById = new Map(v.categories.map((c) => [c.id, c]));
    vocab.byId = new Map(v.words.map((w) => [w.id, w]));
    vocab.loaded = true;
  } catch (e) { console.warn("Kelime listesi yüklenemedi", e); }
  return vocab;
}

export const wordsOfLevel = (n) => vocab.words.filter((w) => w.lvl === n);
export const wordsOfCat = (id) => vocab.words.filter((w) => w.cat === id);
export const key = (w) => "word:" + w.id;
/** Ses: önce assets/audio/words/<id>.mp3, yoksa cihaz sesi harekeli metni okur. */
export const wordClip = (w) => ({ file: `words/${w.id}.mp3`, text: w.vow || w.ar });
export const sentClip = (w) => ({ file: `words/${w.id}-s.mp3`, text: w.sent });
/** "وين ال...؟" sorusu: kayıt dosyası yoksa cihaz sesi okur. */
export const whereClip = (w) => ({ file: `words/${w.id}-q.mp3`, text: `وين ${w.vow || w.ar}؟` });
