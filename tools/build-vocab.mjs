// words/*.json + categories.json → content/vocab.json (uygulamanın okuduğu tek dosya).
// Seviyeler: kelimeler zorluğa göre sıralanır, aynı zorlukta kategoriler sırayla karıştırılır,
// sonra 100'erli 10 seviyeye bölünür. Kullanım: node tools/build-vocab.mjs
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const base = new URL("../app/content/", import.meta.url);
const cats = JSON.parse(readFileSync(new URL("categories.json", base))).categories;
export const LEVEL_SIZE = 100;

/** Saf fonksiyon (test edilir): seviye ve sıra atar. */
export function assignLevels(wordsByCat, catOrder, size = LEVEL_SIZE) {
  const buckets = new Map(); // zorluk -> kategori -> kelimeler
  for (const c of catOrder) for (const w of wordsByCat[c] || []) {
    if (!buckets.has(w.difficulty)) buckets.set(w.difficulty, new Map());
    const b = buckets.get(w.difficulty);
    if (!b.has(c)) b.set(c, []);
    b.get(c).push(w);
  }
  const ordered = [];
  for (const d of [...buckets.keys()].sort((a, b) => a - b)) {
    const lists = catOrder.map((c) => buckets.get(d).get(c) || []);
    for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) if (i < l.length) ordered.push(l[i]);
  }
  return ordered.map((w, i) => ({ ...w, lvl: Math.floor(i / size) + 1, ord: i }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const byCat = {};
  let missing = [];
  for (const c of cats) {
    const f = new URL(`words/${c.id}.json`, base);
    if (!existsSync(f)) { missing.push(c.id); continue; }
    byCat[c.id] = JSON.parse(readFileSync(f, "utf8")).words.map((w) => ({ ...w, cat: c.id, ...(c.pictureQuiz === false ? { pq: false } : {}) }));
  }
  const words = assignLevels(byCat, cats.map((c) => c.id));
  const levels = Math.ceil(words.length / LEVEL_SIZE);
  const out = { _note: "Otomatik üretildi: node tools/build-vocab.mjs. Elle düzenlemeyin; kaynak words/*.json.", categories: cats, levels, words };
  writeFileSync(new URL("vocab.json", base), JSON.stringify(out) + "\n");
  console.log(`vocab: ${words.length} kelime, ${levels} seviye${missing.length ? `; eksik kategori: ${missing.join(", ")}` : ""}`);
}
