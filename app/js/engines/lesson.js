// Ders motoru (kural tabanlı): sıradaki kelimeler, seviye durumu, tekrar listesi. Saf fonksiyonlar.
import { statusOf, priority } from "./srs.js";

export const LESSON_SIZE = 5;
export const LEVEL_PASS = 0.8; // seviyedeki kelimelerin %80'i en az bir kez doğru bilinince sonraki seviye açılır

const answered = (it) => !!it && it.correct + it.wrong > 0;
/** Resimli kelime cevaplanınca, resimsiz kelime kartı görülünce "çalışılmış" sayılır (resimsiz kelime soruya giremez). */
const studiedWord = (w, it) => (pictured(w) ? answered(it) : !!it && it.shown > 0);

/** Seviyenin henüz derste çalışılmamış ilk n kelimesi (sıra: ord). */
export function nextLessonWords(levelWords, items, n = LESSON_SIZE) {
  return [...levelWords].sort((a, b) => a.ord - b.ord).filter((w) => !studiedWord(w, items.get("word:" + w.id))).slice(0, n);
}

export function levelStats(levelWords, items, now) {
  let studied = 0, learned = 0, good = 0, review = 0, pics = 0;
  for (const w of levelWords) {
    const it = items.get("word:" + w.id);
    if (pictured(w)) pics++;
    if (studiedWord(w, it)) studied++;
    if (it?.correct > 0) learned++;
    const st = statusOf(it, now);
    if (st === "good" || st === "mastered") good++;
    if (st === "review") review++;
  }
  const total = levelWords.length;
  return { total, studied, learned, good, review, done: total > 0 && studied === total && learned >= Math.ceil(pics * LEVEL_PASS) };
}

/** Tekrar zamanı gelmiş ya da yanlış bilinmiş kelimeler (öncelik sırasıyla). */
export function dueWords(words, items, now, n = 8) {
  return words.map((w) => ({ w, it: items.get("word:" + w.id) }))
    .filter(({ it }) => statusOf(it, now) === "review")
    .sort((a, b) => priority(b.it, now) - priority(a.it, now))
    .slice(0, n).map((x) => x.w);
}

/** Resimli soruya girebilir mi: emojisi var ve kategorisi resimli soruya uygun (pq !== false). */
export function pictured(w) { return !!w.emoji && w.pq !== false; }

/** Çeldirici seç: farklı emoji ve farklı kelime; önce aynı kategori/seviye havuzundan. */
export function distractors(target, pools, n, rnd = Math.random) {
  const out = [], seenEmoji = new Set([target.emoji]);
  for (const pool of pools) {
    const shuffled = [...pool].sort(() => rnd() - 0.5);
    for (const w of shuffled) {
      if (out.length >= n) return out;
      if (w.id === target.id || !pictured(w) || seenEmoji.has(w.emoji)) continue;
      seenEmoji.add(w.emoji); out.push(w);
    }
  }
  return out;
}

/** Seviye testi sonucu: her seviyeden 3 soru, en az 2 doğru ise geçilir; ilk kalınan seviye başlangıçtır. */
export function placementResult(perLevel) {
  let lvl = 1;
  for (const r of perLevel) { if (r.correct >= 2) lvl = r.level + 1; else break; }
  return lvl;
}

/** Kelimeden resimli soru üretir (ui/quiz.js biçimi). */
export function wordQuestion(w, pools, nOpt, clips) {
  const opts = [w, ...distractors(w, pools, nOpt - 1)];
  return {
    id: "word:" + w.id, kind: "word", answer: w.id, ask: clips.where(w),
    options: opts.map((o) => ({ key: o.id, pic: o.emoji, label: o.ar, clip: clips.word(o) })),
  };
}

/** Zorluk: çalışılan kelime sayısına göre 2 → 3 → 4 seçenek. */
export const wordOptionCount = (learnedCount) => (learnedCount < 30 ? 2 : learnedCount < 150 ? 3 : 4);
