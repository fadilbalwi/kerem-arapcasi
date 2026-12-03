// Ortak oyun motoru: oyun bağlamı (havuzlar, zorluk), zorluk istatistiği ve yardımcılar.
// Tüm oyunlar aynı kuralları paylaşır: süre yok, can yok, ceza yok; yalnızca ilk deneme kaydedilir.
import { db } from "../core/db.js";
import { content } from "../core/content.js";
import { vocab, wordsOfLevel } from "../core/vocab.js";
import { progress } from "../engines/progress.js";
import { pictured } from "../engines/lesson.js";
import { priority } from "../engines/srs.js";
import { settings } from "../core/settings.js";

export const ROUND = 6;
export const shuffle = (a, rnd = Math.random) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const pickOne = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];

/** Oyun zorluğu: o oyunda ilk denemede doğru cevap sayısına göre 2 → 3 → 4 seçenek. */
export const gameOptionCount = (correct) => (correct < 12 ? 2 : correct < 40 ? 3 : 4);

/** Arapça yazıyı harf kimliklerine çevirir (harekeler atılır, أ إ آ → ا). Alfabede olmayan harf varsa null. */
const DIAC = /[ً-ْـٰ]/g;
export function toLetters(ar, letters) {
  const map = new Map(letters.map((l) => [l.char, l]));
  const out = [];
  for (const ch of ar.replace(DIAC, "").replace(/[أإآ]/g, "ا")) {
    if (ch === " ") return null;
    const l = map.get(ch);
    if (!l) return null;
    out.push(l);
  }
  return out;
}
export const firstLetter = (w, letters) => { const s = w.ar.replace(DIAC, "").replace(/^[أإآ]/, "ا")[0]; return letters.find((l) => l.char === s) || null; };

/**
 * Oyun havuzu: önce çocuğun gördüğü/çalıştığı resimli kelimeler (önceliğe göre),
 * yetmezse mevcut seviyeye kadar olan kelimeler ders sırasıyla eklenir. Böylece oyunlar
 * çoğunlukla bildiği kelimeleri tekrar ettirir.
 */
export function buildPool(words, wItems, level, now, min = 24, focus = []) {
  const inFocus = (w) => !focus.length || focus.includes(w.cat);
  const seen = words.filter((w) => pictured(w) && inFocus(w) && wItems.get("word:" + w.id)?.shown > 0)
    .sort((a, b) => priority(wItems.get("word:" + b.id), now) - priority(wItems.get("word:" + a.id), now));
  const ids = new Set(seen.map((w) => w.id));
  // Odak kategorisi seçiliyse, yeterli kelime için o kategoride iki üst seviyeye kadar bakılır.
  const maxLvl = Math.max(level, 1) + (focus.length ? 2 : 0);
  const fill = words.filter((w) => pictured(w) && inFocus(w) && !ids.has(w.id) && w.lvl <= maxLvl).sort((a, b) => a.ord - b.ord);
  let pool = [...seen, ...fill].slice(0, Math.max(min, seen.length));
  if (focus.length && pool.length < 8) pool = buildPool(words, wItems, level, now, min); // odak çok darsa tüm kategoriler
  return pool;
}

export async function makeContext(gameId) {
  const now = Date.now();
  const items = await db.allItems();
  const wItems = new Map(items.filter((i) => i.kind === "word").map((i) => [i.id, i]));
  const lItems = new Map(items.filter((i) => i.kind === "letter").map((i) => [i.id, i]));
  const level = await db.get("vocabLevel", 1);
  const stats = (await db.get("gameStats", {}))[gameId] || { played: 0, correct: 0, total: 0 };
  return {
    now, level, stats, wItems, lItems,
    letters: content.letters,
    words: vocab.words,
    cats: vocab.cats,
    levelWords: wordsOfLevel(level),
    pool: buildPool(vocab.words, wItems, level, now, 24, settings.get().focusCats || []),
    nOpt: gameOptionCount(stats.correct),
  };
}

/** Oyun sonu: yıldız, istatistik ve olay kaydı. */
export async function finishGame(gameId, { score, total }) {
  const all = await db.get("gameStats", {});
  const s = all[gameId] || { played: 0, correct: 0, total: 0 };
  all[gameId] = { played: s.played + 1, correct: s.correct + score, total: s.total + total, last: Date.now() };
  await db.set("gameStats", all);
  if (score) await progress.addStars(score);
  await progress.event("game_done", { game: gameId, score, total });
}
